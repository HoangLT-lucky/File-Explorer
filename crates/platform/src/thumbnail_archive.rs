//! Bounded classic ZIP index shared by thumbnails and document previews.
//! The worker never opens members by path or interprets document content.
use flate2::read::DeflateDecoder;
use std::io::{Read, Seek, SeekFrom};

const PREVIEW_LIMIT: usize = 8 * 1024 * 1024;
const NAMES: &[&[u8]] = &[
    b"docProps/thumbnail.jpeg",
    b"docProps/thumbnail.jpg",
    b"docProps/thumbnail.png",
    b"Thumbnails/thumbnail.png",
];

fn number(bytes: &[u8], offset: usize, width: usize) -> usize {
    bytes[offset..offset + width]
        .iter()
        .rev()
        .fold(0, |value, byte| (value << 8) | usize::from(*byte))
}

fn read_at(input: &mut (impl Read + Seek), offset: u64, size: usize) -> Option<Vec<u8>> {
    input.seek(SeekFrom::Start(offset)).ok()?;
    let mut bytes = vec![0; size];
    input.read_exact(&mut bytes).ok()?;
    Some(bytes)
}

pub struct Member {
    pub name: Vec<u8>,
    pub plain: usize,
    pub compressed: usize,
    local: u64,
    central: u64,
    flags: usize,
    method: usize,
    crc: u32,
}
pub fn members(input: impl Read + Seek) -> Option<Vec<Member>> {
    bounded_members(input, 512 * 1024 * 1024, 8192, false)
}
pub(crate) fn bounded_members(
    mut input: impl Read + Seek,
    max_size: u64,
    max_entries: usize,
    strict: bool,
) -> Option<Vec<Member>> {
    let mut result = Vec::new();
    let length = input.seek(SeekFrom::End(0)).ok()?;
    if !(22..=max_size).contains(&length) {
        return None;
    }
    let tail_len = length.min(22 + u64::from(u16::MAX)) as usize;
    let tail_start = length - tail_len as u64;
    let tail = read_at(&mut input, tail_start, tail_len)?;
    let end = (0..=tail.len() - 22).rev().find(|&i| {
        &tail[i..i + 4] == b"PK\x05\x06" && number(&tail, i + 20, 2) == tail.len() - i - 22
    })?;
    let entries = number(&tail, end + 10, 2);
    let central_size = number(&tail, end + 12, 4);
    let central = number(&tail, end + 16, 4) as u64;
    if number(&tail, end + 4, 4) != 0
        || number(&tail, end + 8, 2) != entries
        || entries > max_entries
        || central_size > PREVIEW_LIMIT
        || central + central_size as u64 > tail_start + end as u64
        || (strict
            && (central + central_size as u64 != tail_start + end as u64
                || tail[end + 4..].windows(4).any(|v| v == b"PK\x05\x06")
                || (end >= 20 && &tail[end - 20..end - 16] == b"PK\x06\x07")))
    {
        return None;
    }
    let directory = read_at(&mut input, central, central_size)?;
    let mut offset = 0;
    for _ in 0..entries {
        let header = directory.get(offset..offset + 46)?;
        if &header[..4] != b"PK\x01\x02" {
            return None;
        }
        let name_len = number(header, 28, 2);
        let name = directory.get(offset + 46..offset + 46 + name_len)?;
        offset += 46 + name_len + number(header, 30, 2) + number(header, 32, 2);
        if offset > directory.len() {
            return None;
        }
        result.push(Member {
            name: name.to_vec(),
            plain: number(header, 24, 4),
            compressed: number(header, 20, 4),
            local: number(header, 42, 4) as u64,
            central,
            flags: number(header, 8, 2),
            method: number(header, 10, 2),
            crc: number(header, 16, 4) as u32,
        });
    }
    if strict && offset != directory.len() {
        return None;
    }
    Some(result)
}

impl Member {
    pub fn read(&self, mut input: impl Read + Seek) -> Option<Vec<u8>> {
        if self.flags & 1 != 0 {
            return None;
        }
        let (compressed, plain, local, central) =
            (self.compressed, self.plain, self.local, self.central);
        if !(1..=PREVIEW_LIMIT).contains(&compressed)
            || !(1..=PREVIEW_LIMIT).contains(&plain)
            || local + 30 > central
        {
            return None;
        }
        let local_header = read_at(&mut input, local, 30)?;
        if &local_header[..4] != b"PK\x03\x04"
            || number(&local_header, 6, 2) & 1 != 0
            || number(&local_header, 8, 2) != self.method
            || number(&local_header, 26, 2) != self.name.len()
            || read_at(&mut input, local + 30, self.name.len())? != self.name
        {
            return None;
        }
        let data =
            local + 30 + (number(&local_header, 26, 2) + number(&local_header, 28, 2)) as u64;
        if data + compressed as u64 > central {
            return None;
        }
        let bytes = read_at(&mut input, data, compressed)?;
        let decoded = match self.method {
            0 if compressed == plain => bytes,
            8 => {
                let mut output = Vec::with_capacity(plain);
                DeflateDecoder::new(bytes.as_slice())
                    .take(plain as u64 + 1)
                    .read_to_end(&mut output)
                    .ok()?;
                if output.len() != plain {
                    return None;
                }
                output
            }
            _ => return None,
        };
        (crc32fast::hash(&decoded) == self.crc).then_some(decoded)
    }
}

pub fn embedded(mut input: impl Read + Seek) -> Option<Vec<u8>> {
    let member = members(&mut input)?
        .into_iter()
        .find(|m| NAMES.contains(&m.name.as_slice()))?;
    let image = member.read(input)?;
    (image.starts_with(b"\x89PNG\r\n\x1a\n") || image.starts_with(b"\xff\xd8\xff")).then_some(image)
}

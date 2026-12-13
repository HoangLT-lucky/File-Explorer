use super::*;
use crate::thumbnail_archive;
use std::io::{Cursor, SeekFrom};

pub(super) fn list(input: &mut Input<'_>) -> Result<Content> {
    let names = match input.extension.to_ascii_lowercase().as_str() {
        "zip" => {
            let members = thumbnail_archive::members(&mut input.file).ok_or(Failure::Invalid)?;
            if members.len() > 1024 {
                return Err(Failure::Limit);
            }
            members
                .into_iter()
                .map(|m| {
                    format!(
                        "{}\t{} B",
                        clean_name(&String::from_utf8_lossy(&m.name)),
                        m.plain
                    )
                })
                .collect()
        }
        "tar" => tar(&mut input.file, input.cancelled)?,
        "7z" => {
            if !cfg!(target_os = "macos") {
                return Err(Failure::Unsupported);
            }
            let raw = worker::run(
                Some(input.file.try_clone()?),
                1536,
                "7z",
                7,
                input.cancelled,
            )
            .ok_or(Failure::Unavailable)?;
            String::from_utf8_lossy(&raw)
                .split_terminator('\0')
                .map(clean_name)
                .collect()
        }
        _ => {
            let gzip = flate2::read::GzDecoder::new(input.file.take(8 * MIB));
            let name = gzip
                .header()
                .ok_or(Failure::Invalid)?
                .filename()
                .map(|s| clean_name(&String::from_utf8_lossy(s)))
                .unwrap_or_else(|| "GZIP stream".into());
            let mut data = Vec::new();
            gzip.take(8 * MIB + 1)
                .read_to_end(&mut data)
                .map_err(|_| Failure::Invalid)?;
            if data.len() > 8 * MIB as usize {
                return Err(Failure::Limit);
            }
            if data.get(257..262) == Some(b"ustar") {
                tar(Cursor::new(data), input.cancelled)?
            } else {
                vec![format!("{name}\t{} B", data.len())]
            }
        }
    };
    let listing = names.join("\n");
    if listing.len() > TEXT_LIMIT {
        return Err(Failure::Limit);
    }
    Ok(Content::Text(if names.is_empty() {
        "Empty archive".into()
    } else {
        listing
    }))
}

fn octal(data: &[u8]) -> Result<u64> {
    let text = std::str::from_utf8(data).map_err(|_| Failure::Invalid)?;
    u64::from_str_radix(text.trim_matches([' ', '\0']), 8).map_err(|_| Failure::Invalid)
}
fn tar(mut reader: impl Read + Seek, cancelled: &dyn Fn() -> bool) -> Result<Vec<String>> {
    let length = reader.seek(SeekFrom::End(0))?;
    reader.rewind()?;
    let mut out = vec![];
    let mut h = [0u8; 512];
    for _ in 0..=1024 {
        if cancelled() {
            return Err(Failure::Cancelled);
        }
        reader.read_exact(&mut h).map_err(|_| Failure::Invalid)?;
        if h == [0; 512] {
            return Ok(out);
        }
        let checksum = octal(&h[148..156])?;
        h[148..156].fill(b' ');
        if h.iter().map(|&v| u64::from(v)).sum::<u64>() != checksum {
            return Err(Failure::Invalid);
        }
        let size = octal(&h[124..136])?;
        let next = reader
            .stream_position()?
            .checked_add(size.checked_next_multiple_of(512).ok_or(Failure::Invalid)?)
            .ok_or(Failure::Invalid)?;
        if next > length {
            return Err(Failure::Invalid);
        }
        if !matches!(h[156], b'x' | b'g' | b'L' | b'K') {
            let name = |v: &[u8]| {
                clean_name(&String::from_utf8_lossy(
                    v.split(|b| *b == 0).next().unwrap_or_default(),
                ))
            };
            let prefix = name(&h[345..500]);
            let leaf = name(&h[..100]);
            let path = if prefix.is_empty() {
                leaf
            } else {
                format!("{prefix}/{leaf}")
            };
            out.push(format!("{path}\t{size} B"));
        }
        reader.seek(SeekFrom::Start(next))?;
    }
    Err(Failure::Limit)
}

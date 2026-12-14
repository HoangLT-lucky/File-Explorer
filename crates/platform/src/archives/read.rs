use super::*;
use std::io::{BufRead, BufReader, SeekFrom};

// Poll even while a codec is reading headers, seeking or discarding padding.
struct Checked<'a, 'b>(&'a Job<'b>, File);
impl Read for Checked<'_, '_> {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        self.0.check().map_err(io::Error::other)?;
        self.1.read(buf)
    }
}
impl Seek for Checked<'_, '_> {
    fn seek(&mut self, pos: SeekFrom) -> io::Result<u64> {
        self.0.check().map_err(io::Error::other)?;
        self.1.seek(pos)
    }
}
struct Scan<'a, 'b> {
    job: &'a Job<'b>,
    tree: Catalog,
    target: Target<'a>,
    capacity: u64,
}
impl Job<'_> {
    pub(super) fn scan(&self, source: &Input, target: Target<'_>) -> Result<Catalog> {
        leaf(&source.name)?;
        let format = Format::detect(&source.name)?;
        self.verify(format)?;
        let packed = source.meta.logical_size.ok_or(CHANGED)?;
        if packed > 2304 * MIB {
            return Err(LIMIT);
        }
        let mut f = BufReader::new(Checked(self, self.open(source, self.id)?));
        let mut scan = Scan {
            job: self,
            tree: Catalog::default(),
            target,
            capacity: self.limits.capacity(packed),
        };
        let result = match format {
            Format::Zip => scan.zip(f),
            Format::Seven => scan.seven(f),
            Format::Tar => scan.tar(&mut f),
            Format::TarGz | Format::Gzip => {
                let mut trailer = [0; 4];
                f.seek(SeekFrom::End(-4))
                    .and_then(|_| f.read_exact(&mut trailer))
                    .and_then(|_| f.rewind())
                    .map_err(|_| INVALID)?;
                let mut gzip = flate2::bufread::GzDecoder::new(f);
                if format == Format::TarGz {
                    scan.tar(&mut gzip)?
                } else {
                    let header = gzip.header().ok_or(INVALID)?;
                    let name = match header.filename() {
                        Some(raw) => std::str::from_utf8(raw).map_err(|_| UNSAFE)?,
                        None => source.name.rsplit_once('.').ok_or(INVALID)?.0,
                    }
                    .to_string();
                    leaf(&name)?;
                    scan.entry(&name, false, u32::from_le_bytes(trailer).into(), &mut gzip)?;
                }
                if !gzip
                    .into_inner()
                    .fill_buf()
                    .map_err(|_| INVALID)?
                    .is_empty()
                {
                    return Err(INVALID);
                }
                Ok(())
            }
        };
        self.check_root()?;
        result?;
        self.open(source, self.id)?;
        Ok(scan.tree)
    }
}
impl Scan<'_, '_> {
    fn entry(&mut self, name: &str, dir: bool, size: u64, r: &mut dyn Read) -> Result<()> {
        self.job.check()?;
        let path = if dir {
            name.strip_suffix('/').unwrap_or(name)
        } else {
            name
        };
        let before = self.tree.total;
        self.tree.insert(path, dir, size, self.job.limits)?;
        if self.tree.total > self.capacity {
            return Err(LIMIT);
        }
        let mut file;
        let mut sink = io::sink();
        let out: &mut dyn Write = match &mut self.target {
            Target::Preview(p, out) if *p == path => {
                if size > 32 * MIB {
                    return Err(LIMIT);
                }
                *out
            }
            Target::Extract(paths, stage)
                if paths.is_none_or(|list| {
                    list.iter().any(|p| {
                        p == path
                            || path
                                .strip_prefix(p)
                                .is_some_and(|rest| rest.starts_with('/'))
                    })
                }) =>
            {
                file = stage.output(path, dir)?;
                match file.as_mut() {
                    Some(f) => f,
                    None => &mut sink,
                }
            }
            _ => &mut sink,
        };
        self.tree
            .consume(path, r, out, |n| self.job.tick(before + n))
    }
    fn zip(&mut self, mut f: BufReader<Checked<'_, '_>>) -> Result<()> {
        // Preflight classic EOCD counts and the 8 MiB directory before codec allocation.
        let members = crate::thumbnail_archive::bounded_members(
            &mut f,
            2304 * MIB,
            self.job.limits.entries,
            true,
        )
        .ok_or(INVALID)?;
        let mut zip = zip::ZipArchive::new(f).map_err(|_| INVALID)?;
        if members.len() != zip.len() || zip.offset() != 0 {
            return Err(INVALID);
        }
        zip.validate_header_consistency().map_err(|_| INVALID)?;
        for (i, raw) in members.iter().enumerate() {
            self.job.check()?;
            let mut item = if self.job.password.is_empty() {
                zip.by_index(i)
            } else {
                zip.by_index_decrypt(i, self.job.password.as_bytes())
            }
            .map_err(|_| INVALID)?;
            let name = std::str::from_utf8(&raw.name).map_err(|_| UNSAFE)?;
            let dir = item.is_dir();
            let mode = item.unix_mode().unwrap_or(0) & 0o170000;
            if item.name().map_err(|_| UNSAFE)? != name
                || item.is_symlink()
                || item.external_attributes() & 0x400 != 0
                || (mode != 0 && mode != if dir { 0o040000 } else { 0o100000 })
            {
                return Err(UNSAFE);
            }
            if item.size() > self.job.limits.capacity(item.compressed_size()) {
                return Err(LIMIT);
            }
            self.entry(name, dir, item.size(), &mut item)?;
        }
        Ok(())
    }
    fn seven(&mut self, f: BufReader<Checked<'_, '_>>) -> Result<()> {
        use sevenz_rust2::{ArchiveReader, Error, Password};
        let mut archive =
            ArchiveReader::new_with_memory_limit(f, Password::from(self.job.password), 64 * 1024)
                .map_err(|_| INVALID)?;
        archive.set_thread_count(1);
        let packed = archive
            .archive()
            .pack_sizes()
            .iter()
            .try_fold(0u64, |sum, &size| sum.checked_add(size))
            .ok_or(INVALID)?;
        self.capacity = self.capacity.min(self.job.limits.capacity(packed));
        let entries = &archive.archive().files;
        if entries.len() > self.job.limits.entries {
            return Err(LIMIT);
        }
        let mut total = 0u64;
        for item in entries {
            total = total.checked_add(item.size).ok_or(LIMIT)?;
            if total > self.capacity || item.size > self.job.limits.member {
                return Err(LIMIT);
            }
            let mode = (item.windows_attributes >> 16) & 0o170000;
            if item.is_anti_item
                || item.windows_attributes & 0x400 != 0
                || (mode != 0
                    && mode
                        != if item.is_directory {
                            0o040000
                        } else {
                            0o100000
                        })
            {
                return Err(UNSAFE);
            }
        }
        let mut fault = INVALID;
        archive
            .for_each_entries(|e, r| {
                self.entry(&e.name, e.is_directory, e.size, r)
                    .map_err(|message| {
                        fault = message;
                        Error::Other(message.into())
                    })?;
                Ok(true)
            })
            .map_err(|_| fault)
    }
    fn tar(&mut self, r: &mut dyn Read) -> Result<()> {
        // Read raw records so extension payloads and trailing padding are bounded too.
        let mut extended = None;
        let mut pending = false;
        let mut root_seen = false;
        let mut overhead = 0u64;
        let mut header = [0u8; 512];
        loop {
            self.job.check()?;
            r.read_exact(&mut header).map_err(|_| INVALID)?;
            overhead += 512;
            if overhead > 32 * MIB {
                return Err(LIMIT);
            }
            if header == [0; 512] {
                if pending {
                    return Err(INVALID);
                }
                let mut zeros = 0;
                loop {
                    self.job.check()?;
                    let n = r.read(&mut header).map_err(|_| INVALID)?;
                    if n == 0 {
                        break;
                    }
                    if header[..n].iter().any(|&b| b != 0) {
                        return Err(INVALID);
                    }
                    zeros += n;
                    if zeros > MIB as usize {
                        return Err(LIMIT);
                    }
                }
                if zeros < 512 || zeros % 512 != 0 {
                    return Err(INVALID);
                }
                return Ok(());
            }
            let h = tar::Header::from_byte_slice(&header);
            let sum = header[..148]
                .iter()
                .chain(&header[156..])
                .map(|v| u32::from(*v))
                .sum::<u32>()
                + 8 * 32;
            if h.cksum().map_err(|_| INVALID)? != sum {
                return Err(INVALID);
            }
            let kind = h.entry_type();
            let size = h.entry_size().map_err(|_| INVALID)?;
            if kind.is_gnu_longname() || kind.is_pax_local_extensions() {
                if size > 64 * 1024 || pending {
                    return Err(LIMIT);
                }
                pending = true;
                overhead += size;
                let mut buf = vec![0; size as usize];
                r.read_exact(&mut buf).map_err(|_| INVALID)?;
                if kind.is_gnu_longname() {
                    extended = Some(
                        std::str::from_utf8(buf.strip_suffix(&[0]).ok_or(INVALID)?)
                            .map_err(|_| UNSAFE)?
                            .to_owned(),
                    );
                } else {
                    if !buf.ends_with(b"\n") || buf.windows(2).any(|p| p == b"\n\n") {
                        return Err(INVALID);
                    }
                    let mut name = None;
                    for ext in tar::PaxExtensions::new(&buf) {
                        let ext = ext.map_err(|_| INVALID)?;
                        match ext.key().map_err(|_| INVALID)? {
                            "path" if name.is_none() => {
                                name = Some(ext.value().map_err(|_| UNSAFE)?.to_owned())
                            }
                            "path" | "size" | "linkpath" => return Err(UNSAFE),
                            key if key.starts_with("GNU.sparse") => return Err(UNSAFE),
                            _ => (),
                        }
                    }
                    extended = name;
                }
            } else {
                if !(kind.is_file() || kind.is_dir()) || h.link_name_bytes().is_some() {
                    return Err(UNSAFE);
                }
                pending = false;
                let name = match extended.take() {
                    Some(s) => s,
                    None => String::from_utf8(h.path_bytes().into_owned()).map_err(|_| UNSAFE)?,
                };
                let path = name.strip_prefix("./").unwrap_or(&name);
                if kind.is_dir() && matches!(name.as_str(), "." | "./") && size == 0 {
                    if root_seen {
                        return Err(UNSAFE);
                    }
                    root_seen = true;
                } else {
                    self.entry(path, kind.is_dir(), size, &mut (&mut *r).take(size))?;
                }
            }
            let pad = (512 - size % 512) % 512;
            r.read_exact(&mut header[..pad as usize])
                .map_err(|_| INVALID)?;
            if header[..pad as usize].iter().any(|&b| b != 0) {
                return Err(INVALID);
            }
        }
    }
}

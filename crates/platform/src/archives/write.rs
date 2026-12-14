use super::*;
use flate2::{Compression, write::GzEncoder};
use sevenz_rust2::{
    ArchiveEntry, ArchiveWriter, Password,
    encoder_options::{AesEncoderOptions, Lzma2Options},
};

struct Source {
    input: Input,
    parent: ObjectId,
}
struct Stream<'a, 'b> {
    job: &'a Job<'b>,
    file: Option<File>,
    left: u64,
    done: u64,
}
impl Read for Stream<'_, '_> {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        self.job.tick(self.done).map_err(io::Error::other)?;
        if self.left == 0 || buf.is_empty() {
            return Ok(0);
        }
        let len = buf.len().min(self.left as usize).min(65536);
        let n = self
            .file
            .as_mut()
            .ok_or(io::ErrorKind::UnexpectedEof)?
            .read(&mut buf[..len])?;
        if n == 0 {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
        self.left -= n as u64;
        self.done += n as u64;
        Ok(n)
    }
}
impl Job<'_> {
    fn collect(&self, source: Source, list: &mut Vec<Source>, tree: &mut Catalog) -> Result<()> {
        self.check()?;
        let path = self.root.join(&source.input.name);
        let meta = &source.input.meta;
        let id = meta.object_id.ok_or(CHANGED)?;
        let current = inspect(&path)?;
        if current.object_id != Some(id)
            || id.volume != self.id.volume
            || meta.kind != current.kind
            || current.modified != meta.modified
            || current.logical_size != meta.logical_size
        {
            return Err(CHANGED);
        }
        let dir = meta.kind == FileKind::Directory;
        tree.insert(
            &source.input.name,
            dir,
            meta.logical_size.unwrap_or(0),
            self.limits,
        )?;
        list.push(source);
        if dir {
            for child in fs::read_dir(&path).map_err(|_| CHANGED)? {
                let child = child.map_err(|_| CHANGED)?.path();
                let name = child
                    .strip_prefix(&self.root)
                    .map_err(|_| UNSAFE)?
                    .to_str()
                    .ok_or(UNSAFE)?
                    .replace(std::path::MAIN_SEPARATOR, "/");
                let meta = inspect(&child)?;
                self.collect(
                    Source {
                        input: Input { name, meta },
                        parent: id,
                    },
                    list,
                    tree,
                )?;
            }
            if inspect(&path)?.object_id != Some(id) {
                return Err(CHANGED);
            }
        }
        Ok(())
    }
    pub fn create(
        &self,
        inputs: Vec<Input>,
        name: &str,
        format: Format,
        level: u8,
        both: bool,
    ) -> Result<String> {
        leaf(name)?;
        self.verify(format)?;
        if inputs.is_empty()
            || inputs.len() > 256
            || level > 9
            || (format == Format::Seven && level > 6)
        {
            return Err(LIMIT);
        }
        if format == Format::Gzip
            && (inputs.len() != 1
                || inputs[0].meta.kind != FileKind::File
                || Format::detect(&format!("{name}.gz"))? != format)
        {
            return Err("GZIP requires one file and a base name without .tar.");
        }
        let mut list = Vec::new();
        let mut tree = Catalog::default();
        for input in inputs {
            leaf(&input.name)?;
            self.collect(
                Source {
                    input,
                    parent: self.id,
                },
                &mut list,
                &mut tree,
            )?;
        }
        let stage = Stage::new(self)?;
        let mut out = stage.output("payload", false)?.ok_or(STORAGE)?;
        let result = self.encode(&list, &mut out, format, level);
        self.check()?;
        result?;
        out.sync_all().map_err(|_| STORAGE)?;
        drop(out);
        stage.publish(
            self,
            Some("payload"),
            name,
            &format!(".{}", format.extension()),
            both,
        )
    }
    fn each(
        &self,
        list: &[Source],
        mut append: impl FnMut(&str, bool, u64, &mut dyn Read) -> Result<()>,
    ) -> Result<()> {
        let mut done = 0;
        for source in list {
            let input = &source.input;
            let dir = input.meta.kind == FileKind::Directory;
            let size = input.meta.logical_size.unwrap_or(0);
            self.tick(done)?;
            let file = if dir {
                None
            } else {
                Some(self.open(input, source.parent)?)
            };
            let mut stream = Stream {
                job: self,
                file,
                left: size,
                done,
            };
            append(&input.name, dir, size, &mut stream)?;
            if stream.left != 0 {
                return Err(CHANGED);
            }
            done += size;
            let after = inspect(&self.root.join(&input.name))?;
            if after.object_id != input.meta.object_id
                || after.modified != input.meta.modified
                || after.logical_size != input.meta.logical_size
            {
                return Err(CHANGED);
            }
        }
        Ok(())
    }
    fn encode(&self, list: &[Source], out: &mut File, format: Format, level: u8) -> Result<()> {
        let compression = Compression::new(level.into());
        match format {
            Format::Zip => {
                let mut archive = zip::ZipWriter::new(out);
                let plain = zip::write::SimpleFileOptions::default()
                    .compression_method(zip::CompressionMethod::Stored);
                let mut options = if level == 0 {
                    plain
                } else {
                    plain
                        .compression_method(zip::CompressionMethod::Deflated)
                        .compression_level(Some(level.into()))
                };
                if !self.password.is_empty() {
                    options = options.with_aes_encryption(zip::AesMode::Aes256, self.password)
                }
                self.each(list, |name, dir, _, r| {
                    if dir {
                        archive.add_directory(name, plain).map_err(|_| STORAGE)?
                    } else {
                        archive.start_file(name, options).map_err(|_| STORAGE)?;
                        io::copy(r, &mut archive).map_err(|_| STORAGE)?;
                    }
                    Ok(())
                })?;
                archive.finish().map_err(|_| STORAGE)?;
            }
            Format::Gzip => {
                let mut encoder = flate2::GzBuilder::new()
                    .filename(list[0].input.name.as_bytes())
                    .write(out, compression);
                self.each(list, |_, _, _, r| {
                    io::copy(r, &mut encoder).map(|_| ()).map_err(|_| STORAGE)
                })?;
                encoder.finish().map_err(|_| STORAGE)?;
            }
            Format::Tar => self.tar(list, out)?,
            Format::TarGz => {
                let mut encoder = GzEncoder::new(out, compression);
                self.tar(list, &mut encoder)?;
                encoder.finish().map_err(|_| STORAGE)?;
            }
            Format::Seven => {
                let mut archive = ArchiveWriter::new(out).map_err(|_| STORAGE)?;
                let methods = || {
                    let mut methods = vec![];
                    if !self.password.is_empty() {
                        let mut aes = AesEncoderOptions::new(Password::from(self.password));
                        aes.num_cycles_power = 19;
                        methods.push(aes.into());
                    }
                    methods.push(Lzma2Options::from_level(level.into()).into());
                    methods
                };
                self.each(list, |name, dir, _, r| {
                    archive.set_content_methods(methods());
                    let item = if dir {
                        ArchiveEntry::new_directory(name)
                    } else {
                        ArchiveEntry::new_file(name)
                    };
                    archive
                        .push_archive_entry(item, (!dir).then_some(r))
                        .map_err(|_| STORAGE)?;
                    Ok(())
                })?;
                // Never reuse the last data stream's IV for the encrypted index.
                archive.set_content_methods(methods());
                archive.finish().map_err(|_| STORAGE)?;
            }
        }
        Ok(())
    }
    fn tar(&self, list: &[Source], out: impl Write) -> Result<()> {
        let mut tar = tar::Builder::new(out);
        self.each(list, |name, dir, size, r| {
            let mut h = tar::Header::new_gnu();
            h.set_size(size);
            h.set_mode(if dir { 0o700 } else { 0o600 });
            h.set_entry_type(if dir {
                tar::EntryType::Directory
            } else {
                tar::EntryType::Regular
            });
            tar.append_data(&mut h, name, r).map_err(|_| STORAGE)
        })?;
        tar.finish().map_err(|_| STORAGE)
    }
}

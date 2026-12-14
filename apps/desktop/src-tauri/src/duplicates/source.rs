use explorer_application::{
    duplicates::{CHANGED, File, LIMIT, Photo, Source},
    preview::Content,
    search::Result,
};
use explorer_contracts::ImageRequest;
use explorer_platform::{
    preview::{self, worker::ImageWorker},
    search::{Candidate, Scope},
};
use std::io::Read;

pub struct Folder {
    pub scope: Scope,
    decoder: ImageWorker,
}
impl Folder {
    pub fn new(scope: Scope) -> Self {
        Self {
            scope,
            decoder: ImageWorker::default(),
        }
    }
    pub fn list(&self, cancel: &dyn Fn() -> bool) -> Result<(Vec<File>, u64)> {
        let mut files = Vec::new();
        let mut skipped = 0;
        let mut bytes = 0;
        skipped += self.scope.walk(cancel, |item| {
            if let Ok(file) = item.snapshot()
                && !file.path.contains([
                    '\u{202a}', '\u{202b}', '\u{202c}', '\u{202d}', '\u{202e}', '\u{2066}',
                    '\u{2067}', '\u{2068}', '\u{2069}',
                ])
            {
                bytes += file.path.len();
                if files.len() >= LIMIT || bytes > 32 * 1024 * 1024 {
                    return Err("Folder exceeds scan limits. Choose a smaller folder.");
                }
                files.push(file);
            } else {
                skipped += 1
            }
            Ok(true)
        })?;
        Ok((files, skipped))
    }
    fn current(&self, file: &File) -> Result<Candidate> {
        let candidate = self.scope.resolve(&file.path).map_err(|_| CHANGED)?;
        if candidate.snapshot()? != *file {
            return Err(CHANGED);
        }
        Ok(candidate)
    }
    pub fn image(file: &File) -> bool {
        preview::detect(file.ext()).is_ok_and(|provider| provider.capabilities().kind == "image")
    }
    pub fn raster(&self, file: &File, cancel: &dyn Fn() -> bool) -> Result<(Vec<u8>, u32, u32)> {
        let request = ImageRequest {
            tile: None,
            prefetch: false,
            metadata_only: false,
            full_raw: false,
        };
        let (Content::Bitmap { png, .. }, Some(info)) = crate::previews::image::render(
            &self.decoder,
            self.open(file)?,
            &file.ext().to_ascii_lowercase(),
            &request,
            cancel,
        )
        .map_err(|_| "Preview unavailable.")?
        else {
            return Err("Preview unavailable.");
        };
        self.check(file)?;
        Ok((png, info.width, info.height))
    }
    pub fn excerpt(&self, file: &File) -> Result<String> {
        let mut bytes = Vec::new();
        self.open(file)?
            .take(2048)
            .read_to_end(&mut bytes)
            .map_err(|_| CHANGED)?;
        self.check(file)?;
        if bytes.is_empty() {
            return Ok("Empty file".into());
        }
        if !bytes.contains(&0)
            && let Ok(text) = std::str::from_utf8(&bytes)
        {
            return Ok(text.into());
        }
        Ok(bytes
            .chunks(16)
            .take(16)
            .map(|row| {
                row.iter()
                    .map(|b| format!("{b:02x}"))
                    .collect::<Vec<_>>()
                    .join(" ")
            })
            .collect::<Vec<_>>()
            .join("\n"))
    }
}
impl Source for Folder {
    type Reader = std::fs::File;
    fn open(&self, file: &File) -> Result<Self::Reader> {
        self.current(file)?.source().map_err(|_| CHANGED)
    }
    fn check(&self, file: &File) -> Result<()> {
        self.current(file).map(|_| ())
    }
    fn photo(&self, file: &File, cancel: &dyn Fn() -> bool) -> Result<Option<Photo>> {
        if !Self::image(file) {
            return Ok(None);
        }
        let (bytes, w, h) = self.raster(file, cancel)?;
        preview::perceptual_hash(&bytes, w, h)
            .map(Some)
            .ok_or("Cannot fingerprint this image.")
    }
}

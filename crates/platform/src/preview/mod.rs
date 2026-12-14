//! Bounded preview providers. No provider accepts a path from the renderer.
use explorer_application::preview::{
    Capabilities, Content, Failure, Fallback, Input, PreviewProvider, Result,
};
use std::io::{Read, Seek};

pub fn matches_snapshot(
    leaf: &std::path::Path,
    stat: &std::fs::Metadata,
    expected: &explorer_application::filesystem::FsMetadata,
) -> bool {
    let actual = crate::filesystem::base_metadata(leaf, stat);
    actual.logical_size == expected.logical_size
        && actual.modified == expected.modified
        && actual.cloud_placeholder != explorer_application::platform::Knowledge::Yes
}

pub const RAW: &str = "arw sr2 srf cr2 cr3 crw nef nrw raf dng orf rw2 pef rwl srw 3fr iiq mos raw";
pub fn is_raw(extension: &str) -> bool {
    RAW.split_ascii_whitespace()
        .any(|item| item.eq_ignore_ascii_case(extension))
}

mod archive;
mod document;
mod text;
pub mod worker;

struct Provider {
    extensions: &'static str,
    capabilities: Capabilities,
    render: fn(&mut Input<'_>) -> Result<Content>,
}

impl PreviewProvider for Provider {
    fn detects(&self, extension: &str) -> bool {
        self.extensions
            .split_ascii_whitespace()
            .any(|x| x.eq_ignore_ascii_case(extension))
    }
    fn capabilities(&self) -> Capabilities {
        self.capabilities
    }
    fn generate(&self, input: &mut Input<'_>) -> Result<Content> {
        input.check()?;
        if !self.detects(input.extension)
            || input.page == 0
            || (!self.capabilities.paged && input.page != 1)
        {
            return Err(Failure::Invalid);
        }
        if input.file.metadata()?.len() > self.capabilities.max_bytes {
            return Err(Failure::Limit);
        }
        input.file.rewind()?;
        let content = (self.render)(input)?;
        input.check()?;
        Ok(content)
    }
}

const fn provider(
    kind: &'static str,
    extensions: &'static str,
    max_bytes: u64,
    render: fn(&mut Input<'_>) -> Result<Content>,
) -> Provider {
    Provider {
        extensions,
        render,
        capabilities: Capabilities {
            kind,
            max_bytes,
            searchable: true,
            paged: false,
            playback: false,
            zoom: true,
            fallback: Fallback::Properties,
        },
    }
}
const fn visual(mut p: Provider, paged: bool, playback: bool) -> Provider {
    p.capabilities.searchable = false;
    p.capabilities.paged = paged;
    p.capabilities.playback = playback;
    p.capabilities.zoom = !playback;
    p
}
const MIB: u64 = 1024 * 1024;
const TEXT_LIMIT: usize = 256 * 1024;
static PROVIDERS: &[Provider] = &[
    visual(provider("image", RAW, 512 * MIB, bitmap), false, false),
    visual(
        provider(
            "image",
            "jpg jpeg jpe png tif tiff webp heic heif avif gif bmp",
            512 * MIB,
            bitmap,
        ),
        false,
        false,
    ),
    visual(
        provider(
            "pdf",
            "pdf",
            if cfg!(windows) { 24 * MIB } else { 512 * MIB },
            bitmap,
        ),
        true,
        false,
    ),
    visual(
        provider("video", "mp4 mov mkv webm", 1024 * 1024 * MIB, media),
        false,
        true,
    ),
    visual(
        provider("audio", "mp3 wav flac", 1024 * 1024 * MIB, media),
        false,
        true,
    ),
    provider(
        "text",
        "txt md markdown rtf",
        TEXT_LIMIT as u64,
        text::plain,
    ),
    provider(
        "code",
        "rs js mjs cjs jsx ts tsx py html htm css json xml yaml yml toml sql",
        TEXT_LIMIT as u64,
        text::plain,
    ),
    provider("table", "csv tsv", TEXT_LIMIT as u64, text::delimited),
    provider("table", "xlsx", 128 * MIB, document::office),
    provider("document", "docx pptx", 128 * MIB, document::office),
    provider(
        "archive",
        "zip tar gz gzip tgz 7z",
        512 * MIB,
        archive::list,
    ),
];
pub fn detect(extension: &str) -> Result<&'static dyn PreviewProvider> {
    PROVIDERS
        .iter()
        .find(|p| p.detects(extension))
        .map(|p| p as &dyn PreviewProvider)
        .ok_or(Failure::Unsupported)
}

fn bitmap(input: &mut Input<'_>) -> Result<Content> {
    let pdf = input.extension.eq_ignore_ascii_case("pdf");
    let number = input.page.to_string();
    let bytes = worker::run(
        Some(input.file.try_clone()?),
        1536,
        if pdf { &number } else { input.extension },
        if pdf {
            6
        } else {
            i32::from(is_raw(input.extension))
        },
        input.cancelled,
    )
    .ok_or(Failure::Unavailable)?;
    let (pages, png) = if pdf {
        let (prefix, png) = bytes.split_at_checked(4).ok_or(Failure::Invalid)?;
        (u32::from_be_bytes(prefix.try_into().unwrap()), png.to_vec())
    } else {
        (1, bytes)
    };
    if !(input.page..=100000).contains(&pages) || !worker::valid_png(&png, 1536) {
        return Err(Failure::Invalid);
    }
    Ok(Content::Bitmap { pages, png })
}

fn media(input: &mut Input<'_>) -> Result<Content> {
    let mut h = [0u8; 12];
    input.file.read_exact(&mut h)?;
    let mime = match input.extension.to_ascii_lowercase().as_str() {
        "mp4" if &h[4..8] == b"ftyp" => "video/mp4",
        "mov" if matches!(&h[4..8], b"ftyp" | b"moov" | b"mdat" | b"wide") => "video/quicktime",
        "mkv" if h.starts_with(b"\x1aE\xdf\xa3") => "video/x-matroska",
        "webm" if h.starts_with(b"\x1aE\xdf\xa3") => "video/webm",
        "wav" if h.starts_with(b"RIFF") && &h[8..] == b"WAVE" => "audio/wav",
        "flac" if h.starts_with(b"fLaC") => "audio/flac",
        "mp3" if h.starts_with(b"ID3") || (h[0] == 255 && h[1] & 0xe0 == 0xe0) => "audio/mpeg",
        _ => return Err(Failure::Invalid),
    };
    Ok(Content::Playback(mime))
}

fn clean_name(name: &str) -> String {
    name.chars()
        .take(512)
        .map(|c| {
            if c.is_control() || matches!(c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}') {
                '�'
            } else {
                c
            }
        })
        .collect()
}

#[cfg(test)]
mod tests;

/// Decode only the bounded, rasterized output of the isolated preview worker.
pub fn perceptual_hash(
    bytes: &[u8],
    width: u32,
    height: u32,
) -> Option<explorer_application::duplicates::Photo> {
    if !worker::valid_png(bytes, 1536) {
        return None;
    }
    let mut decoder = png::Decoder::new(std::io::Cursor::new(bytes));
    decoder.set_ignore_text_chunk(true);
    decoder.set_ignore_iccp_chunk(true);
    decoder.set_limits(png::Limits {
        bytes: 16 * 1024 * 1024,
    });
    decoder.set_transformations(png::Transformations::normalize_to_color8());
    let mut reader = decoder.read_info().ok()?;
    let size = reader.output_buffer_size()?;
    if size > 1536 * 1536 * 4 {
        return None;
    }
    let mut buf = vec![0; size];
    let info = reader.next_frame(&mut buf).ok()?;
    let channels = info.color_type.samples();
    let pixels = buf[..info.buffer_size()].chunks_exact(channels).map(|p| {
        let rgb = if channels < 3 {
            [p[0]; 3]
        } else {
            [p[0], p[1], p[2]]
        };
        if channels == 2 || channels == 4 {
            rgb.map(|v| (u16::from(v) * u16::from(p[channels - 1]) / 255) as u8)
        } else {
            rgb
        }
    });
    explorer_application::duplicates::Photo::from_pixels(
        width,
        height,
        info.width as usize,
        info.height as usize,
        pixels,
    )
}

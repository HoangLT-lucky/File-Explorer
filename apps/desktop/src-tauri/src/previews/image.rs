//! Validate both ends of the image helper protocol before publishing a PNG.
use explorer_application::preview::{Content, Failure, Result};
use explorer_contracts::{ImageInfo, ImageRequest};
use explorer_platform::preview::{is_raw, worker};
use std::fs::File;

pub(crate) fn render(
    decoder: &worker::ImageWorker,
    file: File,
    extension: &str,
    request: &ImageRequest,
    cancelled: &dyn Fn() -> bool,
) -> Result<(Content, Option<ImageInfo>)> {
    let raw = is_raw(extension);
    let max_mib = if matches!(extension, "tif" | "tiff") {
        2048
    } else {
        512
    };
    let max_mib = if request.prefetch { 64 } else { max_mib };
    if file.metadata()?.len() > max_mib * 1024 * 1024 {
        return Err(Failure::Limit);
    }
    if (request.full_raw && (!raw || request.prefetch || request.metadata_only))
        || (request.metadata_only && request.tile.is_some())
    {
        return Err(Failure::Invalid);
    }
    // 0 raster, 1 embedded, 2 native RAW frame, 3/4 properties only.
    let mode = if request.metadata_only {
        3 + u8::from(raw)
    } else if request.full_raw {
        2
    } else {
        u8::from(raw)
    };
    let args = if let Some(tile) = &request.tile {
        if request.prefetch
            || !tile.sample.is_power_of_two()
            || tile.sample > 64
            || tile.x >= 128
            || tile.y >= 128
        {
            return Err(Failure::Invalid);
        }
        format!("{mode}-{}-{}-{}", tile.x, tile.y, tile.sample)
    } else {
        format!("{mode}-0-0-0")
    };
    // Hints come only from the broker's RAW extension allowlist.
    let args = if cfg!(target_os = "macos")
        && (matches!(mode, 2 | 4) || (mode == 1 && request.tile.is_none()))
    {
        format!("{args}-{extension}")
    } else {
        args
    };
    let mut bytes = decoder
        .render(file, &args, cancelled)
        .ok_or(Failure::Unavailable)?;
    if request.metadata_only {
        if bytes.len() >= 65536 {
            return Err(Failure::Limit);
        }
        let info = validate(&bytes, raw, true)?;
        return Ok((Content::Properties, Some(info)));
    }
    let info = if request.tile.is_none() {
        let end = bytes
            .iter()
            .take(65536)
            .position(|b| *b == b'\n')
            .ok_or(Failure::Invalid)?;
        let info = validate(&bytes[..end], raw, false)?;
        bytes.drain(..=end);
        Some(info)
    } else {
        None
    };
    if !worker::valid_png(&bytes, if info.is_some() { 1536 } else { 1024 }) {
        return Err(Failure::Invalid);
    }
    Ok((
        Content::Bitmap {
            pages: 1,
            png: bytes,
        },
        info,
    ))
}

fn validate(bytes: &[u8], raw: bool, metadata: bool) -> Result<ImageInfo> {
    let mut info: ImageInfo = serde_json::from_slice(bytes).map_err(|_| Failure::Invalid)?;
    if !(1..=131072).contains(&info.width)
        || !(1..=131072).contains(&info.height)
        || u64::from(info.width) * u64::from(info.height) > 200_000_000
        || !(1..=8).contains(&info.orientation)
        || info.raw != raw
        || info.fields.len() > 72
        || info.histogram.len() != if metadata { 0 } else { 4 }
        || info.histogram.iter().any(|bins| {
            bins.len() != 256 || bins.iter().map(|&n| u64::from(n)).sum::<u64>() > 1536 * 1536
        })
    {
        return Err(Failure::Invalid);
    }
    let clean = |s: &mut String| {
        *s = s
            .chars()
            .take(256)
            .filter(|c| {
                !c.is_control() && !matches!(c, '\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}')
            })
            .collect();
    };
    clean(&mut info.profile);
    for (group, key, value) in &mut info.fields {
        if !matches!(group.as_str(), "EXIF" | "IPTC" | "XMP") {
            return Err(Failure::Invalid);
        }
        clean(key);
        clean(value);
    }
    Ok(info)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_incompatible_sensor_requests_before_launch() {
        let worker = worker::ImageWorker::default();
        for (ext, full_raw, metadata_only, prefetch) in [
            ("jpg", true, false, false),
            ("arw", true, true, false),
            ("dng", true, false, true),
        ] {
            let request = ImageRequest {
                full_raw,
                metadata_only,
                prefetch,
                tile: None,
            };
            assert_eq!(
                render(
                    &worker,
                    tempfile::tempfile().unwrap(),
                    ext,
                    &request,
                    &|| false
                )
                .unwrap_err(),
                Failure::Invalid
            );
        }
    }
    #[test]
    fn untrusted_metadata_cannot_expand_histograms_or_spoof_names() {
        let mut input = serde_json::json!({"width":10000,"height":10000,"raw":false,"orientation":1,
            "fields":[["XMP","Title","hello\u{202e}world"]],"profile":"Unknown or unsupported",
            "histogram":vec![vec![0;256];4]});
        let parse =
            |value: &serde_json::Value| validate(&serde_json::to_vec(value).unwrap(), false, false);
        assert_eq!(parse(&input).unwrap().fields[0].2, "helloworld");
        for (key, value) in [
            ("width", serde_json::json!(90000)),
            ("orientation", serde_json::json!(9)),
            ("raw", serde_json::json!(true)),
            ("histogram", serde_json::json!([[]])),
        ] {
            let mut invalid = input.clone();
            invalid[key] = value;
            assert!(parse(&invalid).is_err());
        }
        input["histogram"][0][0] = serde_json::json!(u32::MAX);
        assert!(parse(&input).is_err());
    }
}

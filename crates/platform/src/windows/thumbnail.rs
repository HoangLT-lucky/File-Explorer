//! WIC decoding runs in the worker process. Only a brokered read handle is used.
use super::*;
use explorer_application::filesystem::ObjectId;
use std::{
    fs::File,
    io::{self, Write},
    os::windows::{
        fs::OpenOptionsExt,
        io::{AsHandle, AsRawHandle},
    },
    path::{Component, Path},
};
use windows::{
    Win32::{
        Graphics::Imaging::*,
        System::{
            Com::StructuredStorage::{PROPVARIANT, PropVariantClear, PropVariantToUInt32},
            Console::{GetStdHandle, STD_INPUT_HANDLE},
            JobObjects::*,
            Threading::GetCurrentProcess,
        },
    },
    core::Interface,
};

pub(super) fn opened_id(file: &File) -> io::Result<ObjectId> {
    let mut id = FILE_ID_INFO::default();
    // SAFETY: both identity queries borrow the same live handle and exact output types.
    unsafe {
        let handle = HANDLE(file.as_raw_handle());
        if GetFileInformationByHandleEx(
            handle,
            FileIdInfo,
            ptr::from_mut(&mut id).cast(),
            size_of::<FILE_ID_INFO>() as u32,
        )
        .is_err()
        {
            let mut basic = BY_HANDLE_FILE_INFORMATION::default();
            GetFileInformationByHandle(handle, &mut basic).map_err(io::Error::other)?;
            return Ok(ObjectId {
                volume: u64::from(basic.dwVolumeSerialNumber),
                file: (u128::from(basic.nFileIndexHigh) << 32) | u128::from(basic.nFileIndexLow),
            });
        }
    }
    Ok(ObjectId {
        volume: id.VolumeSerialNumber,
        file: u128::from_le_bytes(id.FileId.Identifier),
    })
}

pub fn open_source(
    parent: &Path,
    leaf: &Path,
    root: ObjectId,
    expected: ObjectId,
) -> io::Result<File> {
    open_verified(parent, leaf, root, expected, false)
}

fn safe_handle(file: &File, download: bool) -> io::Result<bool> {
    use windows::Win32::Storage::CloudFilters::*;
    let metadata = file.metadata()?;
    if metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT.0 == 0 {
        return Ok(!download && metadata.file_attributes() & (0x1000 | 0x40000 | 0x400000) == 0);
    }
    let mut tag = FILE_ATTRIBUTE_TAG_INFO::default();
    // SAFETY: file owns the handle, the tag buffer matches FileAttributeTagInfo exactly.
    unsafe {
        GetFileInformationByHandleEx(
            HANDLE(file.as_raw_handle()),
            FileAttributeTagInfo,
            ptr::from_mut(&mut tag).cast(),
            size_of::<FILE_ATTRIBUTE_TAG_INFO>() as u32,
        )
        .map_err(io::Error::other)?;
    }
    if tag.FileAttributes & FILE_ATTRIBUTE_REPARSE_POINT.0 == 0 {
        return Ok(!download);
    }
    // SAFETY: pure classification of attribute/tag scalars.
    let state =
        unsafe { CfGetPlaceholderStateFromAttributeTag(tag.FileAttributes, tag.ReparseTag) };
    Ok(tag.ReparseTag & 0x20000000 == 0
        && state != CF_PLACEHOLDER_STATE_INVALID
        && (state & (CF_PLACEHOLDER_STATE_PLACEHOLDER | CF_PLACEHOLDER_STATE_SYNC_ROOT)).0 != 0
        && (metadata.is_dir()
            || download
            || (state & (CF_PLACEHOLDER_STATE_PARTIAL | CF_PLACEHOLDER_STATE_PARTIALLY_ON_DISK)).0
                == 0))
}

pub(super) fn open_verified(
    parent: &Path,
    leaf: &Path,
    root: ObjectId,
    expected: ObjectId,
    download: bool,
) -> io::Result<File> {
    let mut components = leaf.components();
    if !matches!(components.next(), Some(Component::Normal(_))) || components.next().is_some() {
        return Err(io::Error::other("Invalid thumbnail source"));
    }
    let root_handle = std::fs::OpenOptions::new()
        .access_mode(FILE_READ_ATTRIBUTES.0)
        .custom_flags(FILE_FLAG_BACKUP_SEMANTICS.0 | FILE_FLAG_OPEN_REPARSE_POINT.0)
        .open(parent)?;
    if opened_id(&root_handle)? != root || !safe_handle(&root_handle, false)? {
        return Err(io::Error::other("Directory identity changed"));
    }
    let file = std::fs::OpenOptions::new()
        .read(true)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT.0 | FILE_FLAG_OPEN_NO_RECALL.0)
        .open(parent.join(leaf))?;
    let metadata = file.metadata()?;
    if !metadata.is_file() || !safe_handle(&file, download)? || opened_id(&file)? != expected {
        return Err(io::Error::other("File identity changed"));
    }
    Ok(file)
}

pub(crate) fn create_sidecar(parent: &Path, leaf: &Path, root: ObjectId) -> io::Result<File> {
    use std::os::windows::ffi::OsStrExt;
    if leaf.as_os_str().encode_wide().any(|c| c == 58) {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let _directory = pin_directory(parent, root)?;
    std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT.0)
        .open(parent.join(leaf))
}

// Deny rename/delete sharing while creating a direct child by path.
pub(crate) fn pin_directory(parent: &Path, root: ObjectId) -> io::Result<File> {
    let directory = std::fs::OpenOptions::new()
        .access_mode(FILE_READ_ATTRIBUTES.0)
        .share_mode((FILE_SHARE_READ | FILE_SHARE_WRITE).0)
        .custom_flags(FILE_FLAG_BACKUP_SEMANTICS.0 | FILE_FLAG_OPEN_REPARSE_POINT.0)
        .open(parent)?;
    if opened_id(&directory)? != root
        || directory.metadata()?.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0
    {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    Ok(directory)
}

fn png(width: u32, height: u32, pixels: &[u8]) -> io::Result<()> {
    let mut encoder = png::Encoder::new(io::stdout().lock(), width, height);
    encoder.set_color(png::ColorType::Rgba);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder.write_header().map_err(io::Error::other)?;
    writer.write_image_data(pixels).map_err(io::Error::other)?;
    writer.finish().map_err(io::Error::other)?;
    io::stdout().flush()
}

fn limits(full_raw: bool) -> windows::core::Result<OwnedHandle> {
    // SAFETY: the new unnamed job is local to the worker. Size and class match the supplied struct.
    unsafe {
        let job = OwnedHandle(CreateJobObjectW(None, PCWSTR::null())?);
        let mut info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        info.BasicLimitInformation.LimitFlags =
            JOB_OBJECT_LIMIT_PROCESS_MEMORY | JOB_OBJECT_LIMIT_ACTIVE_PROCESS;
        info.BasicLimitInformation.ActiveProcessLimit = 1;
        info.ProcessMemoryLimit = if full_raw {
            crate::preview::worker::RAW_BUDGET
        } else {
            crate::preview::worker::DECODER_BUDGET
        };
        SetInformationJobObject(
            job.0,
            JobObjectExtendedLimitInformation,
            ptr::from_ref(&info).cast(),
            size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        )?;
        AssignProcessToJobObject(job.0, GetCurrentProcess())?;
        Ok(job)
    }
}

fn orientation(frame: &IWICBitmapFrameDecode) -> u32 {
    // SAFETY: PROPVARIANT values are initialized by WIC and released with the corresponding API.
    let value = unsafe {
        frame.GetMetadataQueryReader().ok().and_then(|reader| {
            for path in [w!("/app1/ifd/{ushort=274}"), w!("/ifd/{ushort=274}")] {
                let mut value = PROPVARIANT::default();
                let result = reader
                    .GetMetadataByName(path, &mut value)
                    .and_then(|()| PropVariantToUInt32(&value));
                let _ = PropVariantClear(&mut value);
                if let Ok(value) = result {
                    return Some(value);
                }
            }
            None
        })
    };
    value.filter(|n| (1..=8).contains(n)).unwrap_or(1)
}

fn transform(value: u32) -> WICBitmapTransformOptions {
    match value {
        2 => WICBitmapTransformFlipHorizontal,
        3 => WICBitmapTransformRotate180,
        4 => WICBitmapTransformFlipVertical,
        5 => WICBitmapTransformOptions(
            WICBitmapTransformRotate90.0 | WICBitmapTransformFlipHorizontal.0,
        ),
        6 => WICBitmapTransformRotate90,
        7 => WICBitmapTransformOptions(
            WICBitmapTransformRotate270.0 | WICBitmapTransformFlipHorizontal.0,
        ),
        8 => WICBitmapTransformRotate270,
        _ => WICBitmapTransformRotate0,
    }
}

fn fields(frame: &IWICBitmapFrameDecode) -> Vec<(&'static str, &'static str, String)> {
    use windows::Win32::System::Com::StructuredStorage::{
        PropVariantToString, PropVariantToUInt64, PropVariantToUInt64Vector,
    };
    // WIC stores EXIF RATIONAL as a numerator in the low word and a denominator in the high word.
    let rational = |n: u64| (n >> 32 != 0).then(|| f64::from(n as u32) / (n >> 32) as f64);
    let mut fields = Vec::new();
    // SAFETY: bounded output buffer and one cleared PROPVARIANT per query.
    unsafe {
        let Ok(reader) = frame.GetMetadataQueryReader() else {
            return fields;
        };
        for (group, label, path) in [
            ("EXIF", "Make", "/ifd/{ushort=271}"),
            ("EXIF", "Model", "/ifd/{ushort=272}"),
            ("EXIF", "Date taken", "/ifd/exif/{ushort=36867}"),
            ("EXIF", "ISO", "/ifd/exif/{ushort=34855}"),
            ("EXIF", "Lens", "/ifd/exif/{ushort=42036}"),
            ("EXIF", "ExposureTime", "/ifd/exif/{ushort=33434}"),
            ("EXIF", "FNumber", "/ifd/exif/{ushort=33437}"),
            ("EXIF", "FocalLength", "/ifd/exif/{ushort=37386}"),
            ("EXIF", "GPSLatitudeRef", "/ifd/gps/{ushort=1}"),
            ("EXIF", "GPSLatitude", "/ifd/gps/{ushort=2}"),
            ("EXIF", "GPSLongitudeRef", "/ifd/gps/{ushort=3}"),
            ("EXIF", "GPSLongitude", "/ifd/gps/{ushort=4}"),
            ("IPTC", "Caption", "/app13/irb/8bimiptc/iptc/Caption"),
            ("IPTC", "Byline", "/app13/irb/8bimiptc/iptc/ByLine"),
            ("IPTC", "City", "/app13/irb/8bimiptc/iptc/City"),
            (
                "IPTC",
                "Copyright",
                "/app13/irb/8bimiptc/iptc/CopyrightNotice",
            ),
            ("XMP", "Rating", "/xmp/xmp:Rating"),
            ("XMP", "Creator tool", "/xmp/xmp:CreatorTool"),
            ("XMP", "Label", "/xmp/xmp:Label"),
            ("XMP", "Date created", "/xmp/xmp:CreateDate"),
            ("XMP", "Headline", "/xmp/photoshop:Headline"),
        ] {
            for prefix in ["", "/app1"] {
                let query: Vec<u16> = format!("{prefix}{path}\0").encode_utf16().collect();
                let mut val = PROPVARIANT::default();
                let mut buffer = [0u16; 257];
                let text = reader
                    .GetMetadataByName(PCWSTR(query.as_ptr()), &mut val)
                    .ok()
                    .and_then(|()| match label {
                        "ExposureTime" | "FNumber" | "FocalLength" => {
                            Some(rational(PropVariantToUInt64(&val).ok()?)?.to_string())
                        }
                        "GPSLatitude" | "GPSLongitude" => {
                            let mut parts = [0u64; 3];
                            let mut n = 0;
                            PropVariantToUInt64Vector(&val, &mut parts, &mut n).ok()?;
                            if n != 3 {
                                return None;
                            }
                            Some(
                                (rational(parts[0])?
                                    + rational(parts[1])? / 60.0
                                    + rational(parts[2])? / 3600.0)
                                    .to_string(),
                            )
                        }
                        _ => {
                            PropVariantToString(&val, &mut buffer).ok()?;
                            let end = buffer.iter().position(|&u| u == 0).unwrap_or(256);
                            Some(String::from_utf16_lossy(&buffer[..end]))
                        }
                    });
                let _ = PropVariantClear(&mut val);
                if let Some(text) = text {
                    fields.push((group, label, text));
                    break;
                }
            }
        }
    }
    fields
}

fn histogram(rgba: &[u8]) -> Vec<Vec<u32>> {
    let mut bins = vec![vec![0; 256]; 4];
    for p in rgba.as_chunks::<4>().0.iter().filter(|p| p[3] != 0) {
        for c in 0..3 {
            bins[c][p[c] as usize] += 1;
        }
        bins[3]
            [(2126 * p[0] as usize + 7152 * p[1] as usize + 722 * p[2] as usize + 5000) / 10000] +=
            1;
    }
    bins
}

fn image_region(args: &str) -> io::Result<[u32; 4]> {
    let parts: Vec<u32> = args
        .split('-')
        .map(str::parse)
        .collect::<Result<_, _>>()
        .map_err(io::Error::other)?;
    if let [raw, x, y, sample] = parts[..]
        && raw <= 4
        && (raw < 3 || (x == 0 && y == 0 && sample == 0))
        && x < 128
        && y < 128
        && sample <= 64
        && (sample == 0 || sample.is_power_of_two())
    {
        return Ok([raw, x, y, sample]);
    }
    Err(io::ErrorKind::InvalidInput.into())
}

fn decode(
    side: u32,
    raw: bool,
    embedded: Option<&[u8]>,
    viewer: Option<[u32; 4]>,
) -> windows::core::Result<(u32, u32, Vec<u8>)> {
    // SAFETY: COM is already initialized. The inherited handle and COM interfaces live
    // through decoding. WIC writes only into the bounded RGBA output allocated below.
    unsafe {
        let factory: IWICImagingFactory =
            CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER)?;
        let handle = GetStdHandle(STD_INPUT_HANDLE)?;
        let mut length = 0;
        GetFileSizeEx(handle, &mut length)?;
        if GetFileType(handle) != FILE_TYPE_DISK
            || !(1..=if viewer.is_some() {
                2147483648
            } else {
                512 * 1024 * 1024
            })
                .contains(&length)
        {
            return Err(windows::core::Error::from(E_INVALIDARG));
        }
        let decoder = if let Some(bytes) = embedded {
            let stream = factory.CreateStream()?;
            stream.InitializeFromMemory(bytes)?;
            factory.CreateDecoderFromStream(&stream, ptr::null(), WICDecodeMetadataCacheOnDemand)?
        } else {
            factory.CreateDecoderFromFileHandle(
                handle.0 as usize,
                ptr::null(),
                WICDecodeMetadataCacheOnDemand,
            )?
        };
        let kind = decoder.GetContainerFormat()?;
        if !raw
            && ![
                GUID_ContainerFormatJpeg,
                GUID_ContainerFormatPng,
                GUID_ContainerFormatWebp,
                GUID_ContainerFormatTiff,
                GUID_ContainerFormatBmp,
                GUID_ContainerFormatGif,
                GUID_ContainerFormatHeif,
            ]
            .contains(&kind)
        {
            return Err(windows::core::Error::from(E_INVALIDARG));
        }
        let frame = decoder.GetFrame(0)?;
        let preview = raw && viewer.is_none_or(|r| r[0] == 1);
        let orientation = if preview { 1 } else { orientation(&frame) };
        let mut source: IWICBitmapSource = if preview {
            decoder.GetPreview().or_else(|_| decoder.GetThumbnail())?
        } else {
            frame.cast()?
        };
        let transform = if viewer.is_some() {
            WICBitmapTransformRotate0
        } else {
            transform(orientation)
        };
        let (mut w, mut h) = (0u32, 0u32);
        source.GetSize(&mut w, &mut h)?;
        let (limit, pixels) = if viewer.is_some() {
            (131072, 200_000_000)
        } else {
            (32000, 64_000_000)
        };
        if !((1..=limit).contains(&w) && (1..=limit).contains(&h))
            || u64::from(w) * u64::from(h) > pixels
        {
            return Err(windows::core::Error::from(E_INVALIDARG));
        }
        if viewer.is_some_and(|r| r[0] >= 3) {
            let info = serde_json::json!({"width":w,"height":h,"raw":raw,"orientation":orientation,
                "profile":"","fields":fields(&frame),"histogram":[]});
            writeln!(io::stdout().lock(), "{info}")
                .map_err(|_| windows::core::Error::from(E_FAIL))?;
            return Ok((0, 0, Vec::new()));
        }
        let (original_width, original_height) = (w, h);
        let [_, x, y, sample] = viewer.unwrap_or_default();
        let (width, height) = if sample > 0 {
            let span = 1024 * sample;
            let (left, top) = (x * span, y * span);
            if left >= w || top >= h {
                return Err(E_INVALIDARG.into());
            }
            let (cw, ch) = (span.min(w - left), span.min(h - top));
            let clip = factory.CreateBitmapClipper()?;
            clip.Initialize(
                &source,
                &WICRect {
                    X: left as i32,
                    Y: top as i32,
                    Width: cw as i32,
                    Height: ch as i32,
                },
            )?;
            source = clip.cast()?;
            (cw.div_ceil(sample), ch.div_ceil(sample))
        } else {
            (
                (w * side / w.max(h).max(side)).max(1),
                (h * side / w.max(h).max(side)).max(1),
            )
        };
        let scaler = factory.CreateBitmapScaler()?;
        scaler.Initialize(&source, width, height, WICBitmapInterpolationModeFant)?;
        let rotator = factory.CreateBitmapFlipRotator()?;
        rotator.Initialize(&scaler, transform)?;
        rotator.GetSize(&mut w, &mut h)?;
        if w == 0 || h == 0 || w > side || h > side {
            return Err(windows::core::Error::from(E_INVALIDARG));
        }
        let mut profile = "Unknown or unsupported · codec output";
        let mut raster: IWICBitmapSource = rotator.cast()?;
        if viewer.is_some() && !raw {
            let input = factory.CreateColorContext()?;
            let mut count = 0;
            if frame
                .GetColorContexts(&mut [Some(input.clone())], &mut count)
                .is_ok()
                && count > 0
            {
                let output = factory.CreateColorContext()?;
                let managed = factory.CreateColorTransformer()?;
                if output.InitializeFromExifColorSpace(1).is_ok()
                    && managed
                        .Initialize(&raster, &input, &output, &GUID_WICPixelFormat32bppRGBA)
                        .is_ok()
                {
                    profile = match input.GetExifColorSpace() {
                        Ok(1) => "sRGB",
                        Ok(2) => "Adobe RGB → sRGB",
                        _ => "Embedded profile → sRGB",
                    };
                    raster = managed.cast()?;
                }
            }
        }
        let converter = factory.CreateFormatConverter()?;
        converter.Initialize(
            &raster,
            &GUID_WICPixelFormat32bppRGBA,
            WICBitmapDitherTypeNone,
            None,
            0.0,
            WICBitmapPaletteTypeCustom,
        )?;
        let mut rgba = vec![0; (w * h * 4) as usize];
        converter.CopyPixels(ptr::null(), w * 4, &mut rgba)?;
        if viewer.is_some() && sample == 0 {
            let info = serde_json::json!({"width":original_width,"height":original_height,
                "raw":raw,"orientation":orientation,"profile":profile,"fields":fields(&frame),
                "histogram":histogram(&rgba)});
            writeln!(io::stdout().lock(), "{info}")
                .map_err(|_| windows::core::Error::from(E_FAIL))?;
        }
        Ok((w, h, rgba))
    }
}

pub fn run(side: u32, mode: i32, extension: &str) -> io::Result<()> {
    let _limits = limits(mode == 8 && extension.starts_with("2-")).map_err(io::Error::other)?;
    if mode == 6 {
        return pdf(side, extension.parse().map_err(io::Error::other)?);
    }
    if mode == 2 {
        let icon = super::shell::type_icon(extension).map_err(io::Error::other)?;
        return png(icon.width, icon.height, &icon.bytes);
    }
    let _com = ComApartment::enter().map_err(io::Error::other)?;
    let embedded = if mode == 3 {
        let file = File::from(std::io::stdin().as_handle().try_clone_to_owned()?);
        Some(
            crate::thumbnail_archive::embedded(file)
                .ok_or_else(|| io::Error::from(io::ErrorKind::InvalidData))?,
        )
    } else {
        None
    };
    let viewer = (mode == 8).then(|| image_region(extension)).transpose()?;
    let raw = mode == 1 || viewer.is_some_and(|r| matches!(r[0], 1 | 2 | 4));
    let (w, h, rgba) = decode(side, raw, embedded.as_deref(), viewer).map_err(io::Error::other)?;
    if viewer.is_some_and(|r| r[0] >= 3) {
        return Ok(());
    }
    png(w, h, &rgba)
}

// WinRT renders pixels only. Keep the source handle inside the memory-limited worker.
fn pdf(side: u32, number: u32) -> io::Result<()> {
    use std::io::Read;
    use windows::{Data::Pdf::*, Graphics::Imaging::BitmapEncoder, Storage::Streams::*};
    let file = File::from(std::io::stdin().as_handle().try_clone_to_owned()?);
    let mut bytes = Vec::new();
    file.take(24 * 1024 * 1024 + 1).read_to_end(&mut bytes)?;
    if !bytes.starts_with(b"%PDF-") || bytes.len() > 24 * 1024 * 1024 || number == 0 {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let render = || -> windows::core::Result<(u32, Vec<u8>)> {
        // SAFETY: dedicated short-lived worker, initialized once before WinRT use.
        unsafe { CoInitializeEx(None, COINIT_MULTITHREADED).ok()? };
        let _com = ComApartment;
        let source = InMemoryRandomAccessStream::new()?;
        let writer = DataWriter::new()?;
        writer.WriteBytes(&bytes)?;
        source.WriteAsync(&writer.DetachBuffer()?)?.join()?;
        source.Seek(0)?;
        let doc = PdfDocument::LoadFromStreamAsync(&source)?.join()?;
        let page = doc.GetPage(number - 1)?;
        let size = page.Size()?;
        let scale = side as f32 / size.Width.max(size.Height);
        if !scale.is_finite() || scale <= 0.0 || size.Width <= 0.0 || size.Height <= 0.0 {
            return Err(E_INVALIDARG.into());
        }
        let options = PdfPageRenderOptions::new()?;
        options.SetBitmapEncoderId(BitmapEncoder::PngEncoderId()?)?;
        options.SetDestinationWidth(((size.Width * scale) as u32).clamp(1, side))?;
        options.SetDestinationHeight(((size.Height * scale) as u32).clamp(1, side))?;
        let output = InMemoryRandomAccessStream::new()?;
        page.RenderWithOptionsToStreamAsync(&output, &options)?
            .join()?;
        let length = output.Size()?;
        if !(24..=12 * 1024 * 1024).contains(&length) {
            return Err(E_INVALIDARG.into());
        }
        output.Seek(0)?;
        let buffer = Buffer::Create(length as u32)?;
        let data = output
            .ReadAsync(&buffer, length as u32, InputStreamOptions::None)?
            .join()?;
        let mut png = vec![0; length as usize];
        DataReader::FromBuffer(&data)?.ReadBytes(&mut png)?;
        Ok((doc.PageCount()?, png))
    };
    let (pages, png) = render().map_err(io::Error::other)?;
    let mut out = io::stdout().lock();
    out.write_all(&pages.to_be_bytes())?;
    out.write_all(&png)?;
    out.flush()
}

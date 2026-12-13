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

fn opened_id(file: &File) -> io::Result<ObjectId> {
    let mut id = FILE_ID_INFO::default();
    // SAFETY: the file owns a live handle, and the output is the precise structure for FileIdInfo.
    unsafe {
        GetFileInformationByHandleEx(
            HANDLE(file.as_raw_handle()),
            FileIdInfo,
            ptr::from_mut(&mut id).cast(),
            size_of::<FILE_ID_INFO>() as u32,
        )
    }
    .map_err(io::Error::other)?;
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
    let mut components = leaf.components();
    if !matches!(components.next(), Some(Component::Normal(_))) || components.next().is_some() {
        return Err(io::Error::other("Invalid thumbnail source"));
    }
    let root_handle = std::fs::OpenOptions::new()
        .access_mode(FILE_READ_ATTRIBUTES.0)
        .custom_flags(FILE_FLAG_BACKUP_SEMANTICS.0 | FILE_FLAG_OPEN_REPARSE_POINT.0)
        .open(parent)?;
    if opened_id(&root_handle)? != root
        || root_handle.metadata()?.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0
    {
        return Err(io::Error::other("Directory identity changed"));
    }
    let file = std::fs::OpenOptions::new()
        .read(true)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT.0)
        .open(parent.join(leaf))?;
    let metadata = file.metadata()?;
    if !metadata.is_file()
        || metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0
        || opened_id(&file)? != expected
    {
        return Err(io::Error::other("File identity changed"));
    }
    Ok(file)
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

fn limits() -> windows::core::Result<OwnedHandle> {
    // SAFETY: the new unnamed job is local to the worker. Size and class match the supplied struct.
    unsafe {
        let job = OwnedHandle(CreateJobObjectW(None, PCWSTR::null())?);
        let mut info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        info.BasicLimitInformation.LimitFlags =
            JOB_OBJECT_LIMIT_PROCESS_MEMORY | JOB_OBJECT_LIMIT_ACTIVE_PROCESS;
        info.BasicLimitInformation.ActiveProcessLimit = 1;
        info.ProcessMemoryLimit = 120 * 1024 * 1024;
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

fn orientation(frame: &IWICBitmapFrameDecode) -> WICBitmapTransformOptions {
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
    match value {
        Some(2) => WICBitmapTransformFlipHorizontal,
        Some(3) => WICBitmapTransformRotate180,
        Some(4) => WICBitmapTransformFlipVertical,
        Some(5) => WICBitmapTransformOptions(
            WICBitmapTransformRotate90.0 | WICBitmapTransformFlipHorizontal.0,
        ),
        Some(6) => WICBitmapTransformRotate90,
        Some(7) => WICBitmapTransformOptions(
            WICBitmapTransformRotate270.0 | WICBitmapTransformFlipHorizontal.0,
        ),
        Some(8) => WICBitmapTransformRotate270,
        _ => WICBitmapTransformRotate0,
    }
}

fn decode(
    side: u32,
    raw: bool,
    embedded: Option<&[u8]>,
) -> windows::core::Result<(u32, u32, Vec<u8>)> {
    // SAFETY: COM is already initialized. The inherited handle and COM interfaces live
    // through decoding. WIC writes only into the bounded RGBA output allocated below.
    unsafe {
        let factory: IWICImagingFactory =
            CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER)?;
        let handle = GetStdHandle(STD_INPUT_HANDLE)?;
        let mut length = 0;
        GetFileSizeEx(handle, &mut length)?;
        if GetFileType(handle) != FILE_TYPE_DISK || !(1..=512 * 1024 * 1024).contains(&length) {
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
        let (source, transform): (IWICBitmapSource, _) = if raw {
            (decoder.GetThumbnail()?, WICBitmapTransformRotate0)
        } else {
            let frame = decoder.GetFrame(0)?;
            (frame.cast()?, orientation(&frame))
        };
        let (mut w, mut h) = (0u32, 0u32);
        source.GetSize(&mut w, &mut h)?;
        if !((1..=32000).contains(&w) && (1..=32000).contains(&h))
            || u64::from(w) * u64::from(h) > 64_000_000
        {
            return Err(windows::core::Error::from(E_INVALIDARG));
        }
        let width = (w * side / w.max(h).max(side)).max(1);
        let height = (h * side / w.max(h).max(side)).max(1);
        let scaler = factory.CreateBitmapScaler()?;
        scaler.Initialize(&source, width, height, WICBitmapInterpolationModeFant)?;
        let rotator = factory.CreateBitmapFlipRotator()?;
        rotator.Initialize(&scaler, transform)?;
        rotator.GetSize(&mut w, &mut h)?;
        if w == 0 || h == 0 || w > side || h > side {
            return Err(windows::core::Error::from(E_INVALIDARG));
        }
        let converter = factory.CreateFormatConverter()?;
        converter.Initialize(
            &rotator,
            &GUID_WICPixelFormat32bppRGBA,
            WICBitmapDitherTypeNone,
            None,
            0.0,
            WICBitmapPaletteTypeCustom,
        )?;
        let mut rgba = vec![0; (w * h * 4) as usize];
        converter.CopyPixels(ptr::null(), w * 4, &mut rgba)?;
        Ok((w, h, rgba))
    }
}

pub fn run(side: u32, mode: i32, extension: &str) -> io::Result<()> {
    let _limits = limits().map_err(io::Error::other)?;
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
    let (w, h, rgba) = decode(side, mode == 1, embedded.as_deref()).map_err(io::Error::other)?;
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

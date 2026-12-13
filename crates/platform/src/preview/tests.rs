use super::*;
use std::io::Write;

fn preview(extension: &str, bytes: &[u8]) -> Result<Content> {
    let mut file = tempfile::tempfile().unwrap();
    file.write_all(bytes).unwrap();
    detect(extension)?.generate(&mut Input {
        file: &mut file,
        extension,
        page: 1,
        cancelled: &|| false,
    })
}

#[test]
fn registry_reports_capabilities_and_bounds() {
    for ext in "JPEG PNG TIFF WebP HEIC AVIF GIF PDF TXT MD RTF DOCX CSV TSV XLSX PPTX MP4 MOV MKV WebM MP3 WAV FLAC RS JS TS PY HTML CSS JSON XML YAML TOML SQL ZIP TAR GZIP 7Z".split_whitespace(){
        let p=detect(ext).unwrap();
        assert_eq!(PROVIDERS.iter().filter(|x|x.detects(ext)).count(),1);
        let cap=p.capabilities();
        assert!(cap.max_bytes>0);
        assert_eq!(cap.paged,ext=="PDF");
        assert_eq!(cap.playback,matches!(ext,"MP4"|"MOV"|"MKV"|"WebM"|"MP3"|"WAV"|"FLAC"));
        assert_eq!(cap.fallback,Fallback::Properties);
    }
    assert!(matches!(detect("xlsm"), Err(Failure::Unsupported)));
    assert_eq!(
        preview("txt", &vec![0; TEXT_LIMIT + 1]).unwrap_err(),
        Failure::Limit
    );
    assert_eq!(preview("md", b"bad\0text").unwrap_err(), Failure::Invalid);
    assert_eq!(
        preview("mp4", b"#EXTM3U\nhttps://example.invalid/").unwrap_err(),
        Failure::Invalid
    );
    assert!(matches!(
        preview("flac", b"fLaC12345678"),
        Ok(Content::Playback("audio/flac"))
    ));
    let mut file = tempfile::tempfile().unwrap();
    for p in PROVIDERS {
        let result = p.generate(&mut Input {
            file: &mut file,
            extension: "txt",
            page: 1,
            cancelled: &|| true,
        });
        assert_eq!(result.unwrap_err(), Failure::Cancelled);
    }
}

#[test]
fn documents_are_inert_and_tables_handle_quoted_newlines() {
    let Content::Text(text) = preview(
        "rtf",
        br"{\rtf1 Hi{\object secret}{\*\fldinst DDE}\par World}",
    )
    .unwrap() else {
        panic!()
    };
    assert_eq!(text, "Hi\nWorld");
    let Content::Table(rows) = preview("csv", b"a,\"b\nc\",\"d\"\"e\"\r\n=1+1,,").unwrap() else {
        panic!()
    };
    assert_eq!(rows, [["a", "b\nc", "d\"e"], ["=1+1", "", ""]]);
    assert_eq!(preview("tsv", &[b'\t'; 100]).unwrap_err(), Failure::Limit);
    let Content::Text(text) = preview("html", b"<script>alert(1)</script>").unwrap() else {
        panic!()
    };
    assert_eq!(text, "<script>alert(1)</script>");
}

// Small synthetic stored ZIPs exercise the same package index as the desktop.
fn zip(parts: &[(&str, &str)]) -> Vec<u8> {
    let mut bytes = Vec::new();
    let mut directory = Vec::new();
    for (name, text) in parts {
        let offset = bytes.len() as u32;
        let mut h = [0u8; 30];
        h[..4].copy_from_slice(b"PK\x03\x04");
        h[14..18].copy_from_slice(&crc32fast::hash(text.as_bytes()).to_le_bytes());
        h[18..22].copy_from_slice(&(text.len() as u32).to_le_bytes());
        h[22..26].copy_from_slice(&(text.len() as u32).to_le_bytes());
        h[26..28].copy_from_slice(&(name.len() as u16).to_le_bytes());
        bytes.extend(h);
        bytes.extend(name.as_bytes());
        bytes.extend(text.as_bytes());
        directory.extend(b"PK\x01\x02\0\0");
        directory.extend(&h[4..]);
        directory.extend([0; 10]);
        directory.extend(offset.to_le_bytes());
        directory.extend(name.as_bytes());
    }
    let offset = bytes.len() as u32;
    bytes.extend(&directory);
    bytes.extend(b"PK\x05\x06\0\0\0\0");
    bytes.extend((parts.len() as u16).to_le_bytes().repeat(2));
    bytes.extend((directory.len() as u32).to_le_bytes());
    bytes.extend(offset.to_le_bytes());
    bytes.extend([0; 2]);
    bytes
}
#[test]
fn office_reads_only_visible_data_and_rejects_dtd_and_corrupt_members() {
    let package = zip(&[
        (
            "xl/sharedStrings.xml",
            "<sst><si><t>A &amp; B</t></si></sst>",
        ),
        (
            "xl/worksheets/sheet1.xml",
            r#"<sheet><row><c t="s"><v>0</v></c><c r="C1"><f>RUN()</f><v>72</v></c></row></sheet>"#,
        ),
        (
            "word/document.xml",
            "<w:p><w:t>Hi</w:t><w:instrText>secret</w:instrText></w:p>",
        ),
        ("ppt/slides/slide2.xml", "<a:p><a:t>second</a:t></a:p>"),
        ("ppt/slides/slide1.xml", "<a:p><a:t>first</a:t></a:p>"),
        ("../vbaProject.bin", "secret"),
    ]);
    let Content::Table(rows) = preview("xlsx", &package).unwrap() else {
        panic!()
    };
    assert_eq!(rows, [["A & B", "", "72"]]);
    let Content::Text(doc) = preview("docx", &package).unwrap() else {
        panic!()
    };
    assert_eq!(doc, "Hi\n");
    let Content::Text(slides) = preview("pptx", &package).unwrap() else {
        panic!()
    };
    assert!(slides.starts_with("Slide 1\nfirst") && slides.ends_with("second\n\n\n"));
    let Content::Text(names) = preview("zip", &package).unwrap() else {
        panic!()
    };
    assert!(names.contains("../vbaProject.bin") && !names.contains("secret"));
    let bad = zip(&[(
        "word/document.xml",
        "<!DOCTYPE x SYSTEM 'file:///bad'><t>x</t>",
    )]);
    assert_eq!(preview("docx", &bad).unwrap_err(), Failure::Unsupported);
    let mut corrupt = package;
    corrupt[52] ^= 1;
    assert_eq!(preview("xlsx", &corrupt).unwrap_err(), Failure::Invalid);
}
#[test]
fn gzip_limits_and_tar_checksum() {
    let mut header = [0u8; 512];
    header[..4].copy_from_slice(b"test");
    header[124..136].copy_from_slice(b"00000000000\0");
    header[148..156].fill(32);
    header[257..262].copy_from_slice(b"ustar");
    let sum = header.iter().map(|b| usize::from(*b)).sum::<usize>();
    header[148..156].copy_from_slice(format!("{sum:06o}\0 ").as_bytes());
    let mut tar = header.to_vec();
    tar.extend([0; 512]);
    let gzip = |bytes: &[u8]| {
        let mut encoder = flate2::write::GzEncoder::new(vec![], flate2::Compression::fast());
        encoder.write_all(bytes).unwrap();
        encoder.finish().unwrap()
    };
    assert!(matches!(preview("gz",&gzip(&tar)),Ok(Content::Text(s)) if s=="test\t0 B"));
    tar[0] = 0;
    assert_eq!(preview("tar", &tar).unwrap_err(), Failure::Invalid);
    assert_eq!(
        preview("gz", &gzip(&vec![1; 8 * 1024 * 1024 + 1])).unwrap_err(),
        Failure::Limit
    );
}

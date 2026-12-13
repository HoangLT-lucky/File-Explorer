//! Only read allowlisted OOXML parts. No relationships, formulas, DTDs or embedded objects.
use super::*;
use crate::thumbnail_archive::{Member, members};
use quick_xml::{
    Reader,
    events::{BytesStart, Event},
};

pub(super) fn office(input: &mut Input<'_>) -> Result<Content> {
    let parts = members(&mut input.file).ok_or(Failure::Invalid)?;
    let extension = input.extension.to_ascii_lowercase();
    let mut remaining = 8 * 1024 * 1024;
    let mut parse = |part: &Member, mode: Mode, shared: &[String]| {
        input.check()?;
        if part.plain > remaining || part.compressed > remaining {
            return Err(Failure::Limit);
        }
        remaining -= part.plain.max(part.compressed);
        let data = part.read(&mut input.file).ok_or(Failure::Invalid)?;
        xml(
            std::str::from_utf8(&data).map_err(|_| Failure::Invalid)?,
            mode,
            shared,
            input.cancelled,
        )
    };
    let find = |name: &[u8]| parts.iter().find(|p| p.name == name);
    match extension.as_str() {
        "docx" => Ok(Content::Text(
            parse(
                find(b"word/document.xml").ok_or(Failure::Invalid)?,
                Mode::Text,
                &[],
            )?
            .text,
        )),
        "pptx" => {
            let mut slides = parts
                .iter()
                .filter_map(|p| {
                    let n = std::str::from_utf8(&p.name)
                        .ok()?
                        .strip_prefix("ppt/slides/slide")?
                        .strip_suffix(".xml")?
                        .parse::<u32>()
                        .ok()?;
                    Some((n, p))
                })
                .collect::<Vec<_>>();
            if slides.is_empty() {
                return Err(Failure::Invalid);
            }
            if slides.len() > 128 {
                return Err(Failure::Limit);
            }
            slides.sort_by_key(|p| p.0);
            let mut text = String::new();
            for (n, p) in slides {
                text.push_str(&format!(
                    "Slide {n}\n{}\n\n",
                    parse(p, Mode::Text, &[])?.text
                ));
                if text.len() > TEXT_LIMIT {
                    return Err(Failure::Limit);
                }
            }
            Ok(Content::Text(text))
        }
        _ => {
            let shared = if let Some(p) = find(b"xl/sharedStrings.xml") {
                parse(p, Mode::Shared, &[])?.strings
            } else {
                vec![]
            };
            let sheet = find(b"xl/worksheets/sheet1.xml").ok_or(Failure::Unsupported)?;
            Ok(Content::Table(parse(sheet, Mode::Sheet, &shared)?.rows))
        }
    }
}
#[derive(PartialEq, Eq, Clone, Copy)]
enum Mode {
    Text,
    Shared,
    Sheet,
}
#[derive(Default)]
struct Output {
    text: String,
    strings: Vec<String>,
    rows: Vec<Vec<String>>,
}

fn cell(start: &BytesStart<'_>, row: &mut Vec<String>) -> Result<bool> {
    let mut indexed = false;
    for attr in start.attributes().with_checks(false).take(32) {
        let attr = attr.map_err(|_| Failure::Invalid)?;
        match attr.key.into_inner() {
            "t" => indexed = attr.value == "s",
            "r" => {
                let mut column = 0;
                for c in attr.value.bytes().take_while(u8::is_ascii_uppercase) {
                    column = column * 26 + usize::from(c - b'A' + 1);
                    if column > 64 {
                        return Err(Failure::Limit);
                    }
                }
                if column > row.len() {
                    row.resize(column - 1, String::new())
                }
            }
            _ => {}
        }
    }
    if row.len() >= 64 {
        return Err(Failure::Limit);
    }
    Ok(indexed)
}
fn xml(
    source: &str,
    mode: Mode,
    shared: &[String],
    cancelled: &dyn Fn() -> bool,
) -> Result<Output> {
    let mut reader = Reader::from_str(source);
    let mut output = Output::default();
    let mut depth = 0usize;
    let mut capture = false;
    let mut indexed = false;
    let mut row = Vec::new();
    let mut used = 0;
    for step in 0..500000 {
        if step % 256 == 0 && cancelled() {
            return Err(Failure::Cancelled);
        }
        match reader.read_event().map_err(|_| Failure::Invalid)? {
            Event::Start(e) => {
                depth += 1;
                if depth > 96 {
                    return Err(Failure::Limit);
                }
                match e.local_name().into_inner() {
                    "t" => capture = true,
                    "v" if mode == Mode::Sheet => capture = true,
                    "c" if mode == Mode::Sheet => {
                        indexed = cell(&e, &mut row)?;
                        output.text.clear();
                    }
                    _ => {}
                }
            }
            Event::Empty(e) => match e.local_name().into_inner() {
                "tab" if mode == Mode::Text => output.text.push('\t'),
                "br" if mode == Mode::Text => output.text.push('\n'),
                "c" if mode == Mode::Sheet => {
                    cell(&e, &mut row)?;
                    row.push(String::new());
                }
                "si" if mode == Mode::Shared => output.strings.push(String::new()),
                _ => {}
            },
            Event::End(e) => {
                depth = depth.checked_sub(1).ok_or(Failure::Invalid)?;
                match e.local_name().into_inner() {
                    "t" | "v" => capture = false,
                    "p" if mode == Mode::Text => output.text.push('\n'),
                    "si" if mode == Mode::Shared => {
                        used += output.text.len();
                        output.strings.push(std::mem::take(&mut output.text));
                    }
                    "c" if mode == Mode::Sheet => {
                        let value = if indexed {
                            let index =
                                output.text.parse::<usize>().map_err(|_| Failure::Invalid)?;
                            shared.get(index).ok_or(Failure::Invalid)?.clone()
                        } else {
                            std::mem::take(&mut output.text)
                        };
                        used += value.len();
                        row.push(value);
                        if row.len() > 64 {
                            return Err(Failure::Limit);
                        }
                    }
                    "row" if mode == Mode::Sheet => output.rows.push(std::mem::take(&mut row)),
                    _ => {}
                }
            }
            Event::Text(t) if capture => output.text.push_str(&t),
            Event::CData(t) if capture => output.text.push_str(&t),
            Event::GeneralRef(r) if capture => {
                if let Some(c) = r.resolve_char_ref().map_err(|_| Failure::Invalid)? {
                    output.text.push(c)
                } else {
                    output.text.push_str(
                        quick_xml::escape::resolve_xml_entity(&r).ok_or(Failure::Invalid)?,
                    )
                }
            }
            Event::DocType(_) => return Err(Failure::Unsupported),
            Event::Eof => {
                return if depth == 0 && !source.trim().is_empty() {
                    Ok(output)
                } else {
                    Err(Failure::Invalid)
                };
            }
            _ => {}
        }
        if used + output.text.len() > TEXT_LIMIT
            || output.rows.len() > 1024
            || output.strings.len() > 65536
        {
            return Err(Failure::Limit);
        }
    }
    Err(Failure::Limit)
}

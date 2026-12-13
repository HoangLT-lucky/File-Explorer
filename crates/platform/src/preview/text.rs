use super::*;

fn read(input: &mut Input<'_>) -> Result<String> {
    let mut bytes = Vec::new();
    input
        .file
        .take(TEXT_LIMIT as u64 + 1)
        .read_to_end(&mut bytes)?;
    if bytes.len() > TEXT_LIMIT {
        return Err(Failure::Limit);
    }
    if bytes.contains(&0) {
        return Err(Failure::Invalid);
    }
    String::from_utf8(
        bytes
            .strip_prefix(b"\xef\xbb\xbf")
            .unwrap_or(&bytes)
            .to_vec(),
    )
    .map_err(|_| Failure::Invalid)
}
pub(super) fn plain(input: &mut Input<'_>) -> Result<Content> {
    let value = read(input)?;
    Ok(Content::Text(
        if input.extension.eq_ignore_ascii_case("rtf") {
            rtf(&value)?
        } else {
            value
        },
    ))
}

// Read visible RTF text only. Skip whole non-text destinations, including nested groups.
fn rtf(s: &str) -> Result<String> {
    if !s.starts_with(r"{\rtf") {
        return Err(Failure::Invalid);
    }
    let mut chars = s.chars().peekable();
    let mut stack = Vec::new();
    let mut skip = false;
    let mut out = String::new();
    while let Some(ch) = chars.next() {
        match ch {
            '{' => {
                if stack.len() >= 128 {
                    return Err(Failure::Limit);
                }
                stack.push(skip);
            }
            '}' => skip = stack.pop().ok_or(Failure::Invalid)?,
            '\\' => {
                let c = chars.next().ok_or(Failure::Invalid)?;
                if c == '*' {
                    skip = true;
                    continue;
                }
                if c == '\'' {
                    let a = chars
                        .next()
                        .and_then(|v| v.to_digit(16))
                        .ok_or(Failure::Invalid)?;
                    let b = chars
                        .next()
                        .and_then(|v| v.to_digit(16))
                        .ok_or(Failure::Invalid)?;
                    if !skip {
                        out.push((16 * a + b) as u8 as char)
                    }
                    continue;
                }
                if !c.is_ascii_alphabetic() {
                    if !skip && matches!(c, '{' | '}' | '\\') {
                        out.push(c)
                    }
                    continue;
                }
                let mut word = c.to_string();
                while chars.peek().is_some_and(char::is_ascii_alphabetic) {
                    word.push(chars.next().unwrap());
                }
                let mut param = String::new();
                if chars.peek() == Some(&'-') {
                    param.push(chars.next().unwrap())
                }
                while chars.peek().is_some_and(char::is_ascii_digit) {
                    param.push(chars.next().unwrap())
                }
                chars.next_if_eq(&' ');
                match word.as_str() {
                    "fonttbl" | "colortbl" | "stylesheet" | "info" | "pict" | "object"
                    | "field" | "fldinst" | "header" | "footer" | "datastore" | "v" => skip = true,
                    "bin" => return Err(Failure::Unsupported),
                    "par" | "line" if !skip => out.push('\n'),
                    "tab" if !skip => out.push('\t'),
                    "u" if !skip => {
                        let code = param.parse::<i32>().map_err(|_| Failure::Invalid)?;
                        out.push(char::from_u32(code as u16 as u32).unwrap_or('�'));
                        chars.next_if_eq(&'?');
                    }
                    _ => {}
                }
            }
            '\r' | '\n' => {}
            _ if !skip => out.push(ch),
            _ => {}
        }
    }
    if !stack.is_empty() {
        return Err(Failure::Invalid);
    }
    Ok(out)
}
pub(super) fn delimited(input: &mut Input<'_>) -> Result<Content> {
    let data = read(input)?;
    let sep = if input.extension.eq_ignore_ascii_case("tsv") {
        '\t'
    } else {
        ','
    };
    let mut rows = Vec::new();
    let mut row = Vec::new();
    let mut cell = String::new();
    let mut quoted = false;
    let mut chars = data.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '"' && (quoted || cell.is_empty()) {
            if quoted && chars.next_if_eq(&'"').is_some() {
                cell.push('"')
            } else {
                quoted = !quoted
            }
        } else if !quoted && (c == sep || c == '\n' || c == '\r') {
            if row.len() >= 64 || rows.len() >= 1024 {
                return Err(Failure::Limit);
            }
            row.push(std::mem::take(&mut cell));
            if c != sep {
                if c == '\r' {
                    chars.next_if_eq(&'\n');
                }
                rows.push(std::mem::take(&mut row));
            }
        } else {
            cell.push(c)
        }
    }
    if quoted {
        return Err(Failure::Invalid);
    }
    if !cell.is_empty() || !row.is_empty() || data.ends_with('"') {
        if row.len() >= 64 || rows.len() >= 1024 {
            return Err(Failure::Limit);
        }
        row.push(cell);
        rows.push(row)
    }
    Ok(Content::Table(rows))
}

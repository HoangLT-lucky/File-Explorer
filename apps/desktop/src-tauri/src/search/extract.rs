//! Reuse bounded document providers and the isolated metadata-only image worker.
use explorer_application::{
    preview::{Content, Input},
    search::{Clause, Entry, Number, Query, Text},
};
use explorer_contracts::{ImageRequest, SearchMark};
use explorer_platform::{
    from_path,
    preview::{self, worker::ImageWorker},
    search::Candidate,
};
use std::{collections::HashMap, path::Path};

pub struct Extractor<'a> {
    decoder: ImageWorker,
    marks: HashMap<&'a str, &'a SearchMark>,
    photos: bool,
    text: bool,
}
impl<'a> Extractor<'a> {
    pub fn new(marks: &'a [SearchMark], content: bool, q: Option<&Query>) -> Self {
        Self {
            decoder: ImageWorker::default(),
            marks: marks.iter().map(|m| (m.key.as_str(), m)).collect(),
            photos: q.is_none_or(|q| {
                q.0.iter().any(|c| {
                    matches!(
                        c,
                        Clause::Contains(Text::Camera | Text::Metadata | Text::Tag, _)
                            | Clause::Range(Number::Rating, _)
                    )
                })
            }),
            text: content
                && q.is_none_or(|q| {
                    q.0.iter()
                        .any(|c| matches!(c, Clause::Contains(Text::Content, _)))
                }),
        }
    }
    fn mark(&self, e: &Entry) -> Option<&SearchMark> {
        if self.marks.is_empty() || e.path.contains('/') {
            return None;
        }
        let units = match from_path(Path::new(e.name())) {
            explorer_application::platform::NativePath::Unix(v) => serde_json::to_value(v),
            explorer_application::platform::NativePath::Windows(v) => serde_json::to_value(v),
        }
        .ok()?;
        let key = serde_json::to_string(&(units, e.size.to_string(), e.modified)).ok()?;
        self.marks.get(key.as_str()).copied()
    }
    pub fn stamp(&self, c: &Candidate) -> String {
        if let Some(m) = self.mark(&c.entry) {
            format!("{}/{}/{}", c.stamp, m.rating, m.tags)
        } else {
            c.stamp.clone()
        }
    }
    pub fn enrich(&self, c: &Candidate, e: &mut Entry, cancel: &dyn Fn() -> bool) -> bool {
        let ext = e.ext().to_ascii_lowercase();
        let mut success = true;
        if let Ok(provider) = preview::detect(&ext) {
            let caps = provider.capabilities();
            if self.text && matches!(caps.kind, "text" | "code" | "document" | "table") {
                let content = c.source().ok().and_then(|mut file| {
                    provider
                        .generate(&mut Input {
                            file: &mut file,
                            extension: &ext,
                            page: 1,
                            cancelled: cancel,
                        })
                        .ok()
                });
                e.content = match content {
                    Some(Content::Text(s)) => s,
                    Some(Content::Table(rows)) => {
                        rows.into_iter().flatten().collect::<Vec<_>>().join(" ")
                    }
                    _ => {
                        success = false;
                        String::new()
                    }
                };
                if e.content.len() > 65536 {
                    e.content.truncate(e.content.floor_char_boundary(65536));
                    success = false;
                }
            } else if self.photos && caps.kind == "image" {
                let request = ImageRequest {
                    tile: None,
                    prefetch: false,
                    metadata_only: true,
                    full_raw: false,
                };
                if let Some((_, Some(info))) = c.source().ok().and_then(|file| {
                    crate::previews::image::render(&self.decoder, file, &ext, &request, cancel).ok()
                }) {
                    e.metadata
                        .push_str(&format!(" {}x{}", info.width, info.height));
                    for (_, key, value) in info.fields {
                        let field = key.rsplit(':').next().unwrap_or("").to_lowercase();
                        match field.as_str() {
                            "make" | "model" => e.camera.push_str(&format!(" {value}")),
                            "rating" => {
                                e.rating =
                                    value.parse().ok().filter(|v| *v <= 5).unwrap_or_default()
                            }
                            "keywords" | "subject" | "label" => {
                                e.tags.push_str(&format!(" {value}"))
                            }
                            "lens" | "lensmodel" | "iso" | "isospeedratings" | "fnumber"
                            | "focallength" | "datetimeoriginal" | "exposuretime" => {
                                e.metadata.push_str(&format!(" {key} {value}"))
                            }
                            _ => {}
                        }
                    }
                } else {
                    success = false;
                }
            }
        }
        if let Some(m) = self.mark(e) {
            e.rating = m.rating;
            e.tags.push(' ');
            e.tags.push_str(&m.tags);
        }
        for s in [&mut e.camera, &mut e.tags, &mut e.metadata] {
            s.truncate(s.floor_char_boundary(4096));
        }
        success
    }
}

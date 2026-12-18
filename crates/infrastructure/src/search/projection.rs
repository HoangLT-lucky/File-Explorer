use explorer_application::search::{Clause, Entry, Number, Query, Result, Text, words};
use std::{ops::Bound::Included, path::Path};
use tantivy::{
    DocAddress, DocSet, Index, IndexWriter, ReloadPolicy, Searcher, TERMINATED,
    query::{
        BooleanQuery, EnableScoring, FuzzyTermQuery, Occur, Query as Predicate, RangeQuery,
        RegexQuery, TermQuery,
    },
    schema::*,
};

const TEXT: [Text; 9] = [
    Text::Name,
    Text::Path,
    Text::Extension,
    Text::Kind,
    Text::Fuzzy,
    Text::Content,
    Text::Camera,
    Text::Tag,
    Text::Metadata,
];
const NUM: [Number; 3] = [Number::Size, Number::Modified, Number::Rating];
const BROKEN: &str = "Index unavailable or damaged. Refresh or rebuild this folder.";
pub const WRITER_BYTES: usize = 48 * 1024 * 1024;

struct Fields {
    key: Field,
    text: [Field; 9],
    number: [Field; 3],
}
fn schema() -> (Schema, Fields) {
    let mut b = Schema::builder();
    let key = b.add_text_field("relative", STRING | STORED);
    let text = TEXT.map(|f| match f {
        Text::Name => b.add_text_field("NameTrigrams", STRING),
        _ => b.add_text_field(&format!("{f:?}"), STRING),
    });
    let number = NUM.map(|f| b.add_u64_field(&format!("{f:?}"), FAST | STORED));
    (b.build(), Fields { key, text, number })
}
// Byte offsets always fall on Unicode scalar boundaries. A short filename
// contributes one term so one- and two-character queries remain searchable.
fn trigrams(value: &str) -> impl Iterator<Item = &str> {
    value
        .char_indices()
        .map(|(i, _)| i)
        .zip(
            value
                .char_indices()
                .skip(3)
                .map(|(i, _)| i)
                .chain(std::iter::once(value.len())),
        )
        .map(|(start, end)| &value[start..end])
}

impl Fields {
    fn clause(&self, c: &Clause) -> Result<Box<dyn Predicate>> {
        match c {
            Clause::Contains(k, v) => {
                let field = self.text[*k as usize];
                if *k == Text::Name && v.chars().nth(2).is_some() {
                    // Bound the intersection even for a long literal. The stored
                    // basename is checked before paging, including overlapping grams.
                    let mut terms = Vec::new();
                    for gram in trigrams(v) {
                        if !terms.contains(&gram) {
                            terms.push(gram);
                            if terms.len() == 8 {
                                break;
                            }
                        }
                    }
                    return Ok(Box::new(BooleanQuery::intersection(
                        terms
                            .into_iter()
                            .map(|gram| {
                                Box::new(TermQuery::new(
                                    Term::from_field_text(field, gram),
                                    IndexRecordOption::Basic,
                                )) as Box<dyn Predicate>
                            })
                            .collect(),
                    )));
                }
                let term = Term::from_field_text(field, v);
                Ok(match k {
                    Text::Fuzzy => Box::new(FuzzyTermQuery::new(term, 1, false)),
                    Text::Extension | Text::Kind | Text::Content => {
                        Box::new(TermQuery::new(term, IndexRecordOption::Basic))
                    }
                    _ => {
                        // Only literals reach the automaton, never user-provided regex syntax.
                        let mut pattern = String::from(".*");
                        for ch in v.chars() {
                            if r"\.^$|?*+()[]{}".contains(ch) {
                                pattern.push('\\');
                            }
                            pattern.push(ch);
                        }
                        pattern.push_str(".*");
                        Box::new(
                            RegexQuery::from_pattern(&pattern, field)
                                .map_err(|_| "Simplify the search text.")?,
                        )
                    }
                })
            }
            Clause::Range(k, r) => {
                let bound = |n| Included(Term::from_field_u64(self.number[*k as usize], n));
                Ok(Box::new(RangeQuery::new(
                    bound(*r.start()),
                    bound(*r.end()),
                )))
            }
        }
    }
}
pub struct Projection {
    index: Index,
    fields: Fields,
}
impl Projection {
    pub fn open(path: &Path, create: bool) -> Result<Self> {
        let (schema, fields) = schema();
        let index = if create {
            Index::create_in_dir(path, schema.clone())
        } else {
            Index::open_in_dir(path)
        }
        .map_err(|_| BROKEN)?;
        if index.schema() != schema {
            return Err(BROKEN);
        }
        Ok(Self { index, fields })
    }
    pub(super) fn intact(&self) -> bool {
        self.index
            .validate_checksum()
            .is_ok_and(|damaged| damaged.is_empty())
    }
    pub fn writer(&self) -> Result<Writer<'_>> {
        Ok(Writer {
            writer: self
                .index
                .writer_with_num_threads(1, WRITER_BYTES)
                .map_err(|_| BROKEN)?,
            fields: &self.fields,
        })
    }
    pub(super) fn checkpoint(&self) -> Result<String> {
        self.index
            .load_metas()
            .map_err(|_| BROKEN)?
            .payload
            .ok_or(BROKEN)
    }
    pub fn reader(&self) -> Result<Reader<'_>> {
        let searcher = self
            .index
            .reader_builder()
            .reload_policy(ReloadPolicy::Manual)
            .try_into()
            .map_err(|_| BROKEN)?
            .searcher();
        Ok(Reader {
            searcher,
            fields: &self.fields,
        })
    }
}
pub struct Writer<'a> {
    writer: IndexWriter,
    fields: &'a Fields,
}
impl Writer<'_> {
    pub fn remove(&self, path: &str) {
        self.writer
            .delete_term(Term::from_field_text(self.fields.key, path));
    }
    pub fn add(&self, e: &Entry) -> Result<()> {
        let mut d = TantivyDocument::new();
        d.add_text(self.fields.key, &e.path);
        for k in TEXT {
            let f = self.fields.text[k as usize];
            let s = e.text(k).to_lowercase();
            if k == Text::Name {
                for gram in trigrams(&s) {
                    d.add_text(f, gram);
                }
            } else if matches!(k, Text::Content | Text::Fuzzy) {
                for word in words(&s) {
                    d.add_text(f, word);
                }
            } else if !s.is_empty() {
                d.add_text(f, s);
            }
        }
        let [size, modified, rating] = self.fields.number;
        d.add_u64(size, e.size);
        if let Some(t) = e.modified {
            d.add_u64(modified, t);
        }
        d.add_u64(rating, e.rating.into());
        self.writer.add_document(d).map_err(|_| BROKEN)?;
        Ok(())
    }
    pub fn commit(self) -> Result<()> {
        self.publish("benchmark")
    }
    pub(super) fn publish(mut self, checkpoint: &str) -> Result<()> {
        let mut transaction = self.writer.prepare_commit().map_err(|_| BROKEN)?;
        transaction.set_payload(checkpoint);
        transaction.commit().map_err(|_| BROKEN)?;
        self.writer.wait_merging_threads().map_err(|_| BROKEN)
    }
}
pub struct Reader<'a> {
    searcher: Searcher,
    fields: &'a Fields,
}
impl Reader<'_> {
    pub fn count(&self) -> u64 {
        self.searcher.num_docs()
    }
    /// Consume live matches in segment order. The visitor can stop at a page boundary.
    pub fn visit(
        &self,
        q: &Query,
        cancel: &dyn Fn() -> bool,
        mut visit: impl FnMut(Entry) -> Result<bool>,
    ) -> Result<()> {
        let names: Vec<_> =
            q.0.iter()
                .filter_map(|c| match c {
                    Clause::Contains(Text::Name, value) => Some(value.as_str()),
                    _ => None,
                })
                .collect();
        let clauses =
            q.0.iter()
                .map(|c| self.fields.clause(c).map(|p| (Occur::Must, p)))
                .collect::<Result<Vec<_>>>()?;
        let weight = BooleanQuery::new(clauses)
            .weight(EnableScoring::disabled_from_searcher(&self.searcher))
            .map_err(|_| BROKEN)?;
        for (i, segment) in self.searcher.segment_readers().iter().enumerate() {
            if cancel() {
                return Err("Cancelled.");
            }
            let mut scorer = weight.scorer(segment, 1.).map_err(|_| BROKEN)?;
            while scorer.doc() != TERMINATED {
                if cancel() {
                    return Err("Cancelled.");
                }
                let id = scorer.doc();
                if !segment.is_deleted(id) {
                    let doc: TantivyDocument = self
                        .searcher
                        .doc(DocAddress::new(i as u32, id))
                        .map_err(|_| BROKEN)?;
                    let number = |k: Number| {
                        doc.get_first(self.fields.number[k as usize])
                            .and_then(|v| v.as_u64())
                    };
                    let e = Entry {
                        path: doc
                            .get_first(self.fields.key)
                            .and_then(|v| v.as_str())
                            .ok_or(BROKEN)?
                            .into(),
                        size: number(Number::Size).ok_or(BROKEN)?,
                        modified: number(Number::Modified),
                        rating: number(Number::Rating).ok_or(BROKEN)? as u8,
                        ..Default::default()
                    };
                    if !names.is_empty() {
                        let name = e.name().to_lowercase();
                        if !names.iter().all(|needle| name.contains(needle)) {
                            scorer.advance();
                            continue;
                        }
                    }
                    if !visit(e)? {
                        return Ok(());
                    }
                }
                scorer.advance();
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn name_candidates_are_verified_before_visiting() {
        let root = tempfile::tempdir().unwrap();
        let index = Projection::open(root.path(), true).unwrap();
        let writer = index.writer().unwrap();
        let names = [
            "a",
            "ab",
            "ABC_bcd",
            "abcd",
            "abcde",
            "aaa",
            "aaaa",
            "ABCD🌏é.jpg",
            "ab🌏É",
            "旅行🦀",
            "旅行",
            "[1].+",
            "abcdefghij-different",
            "abcdefghij-matching",
            "parent/child",
            "deleted-abcd",
        ];
        for name in names {
            writer
                .add(&Entry {
                    path: name.into(),
                    ..Default::default()
                })
                .unwrap();
        }
        writer.remove("deleted-abcd");
        writer.commit().unwrap();
        let reader = index.reader().unwrap();
        for literal in [
            "a",
            "ab",
            "abc",
            "abcd",
            "abcde",
            "aaaa",
            "🌏é",
            "CD🌏É",
            "旅行🦀",
            "旅",
            "旅行",
            "[1]",
            ".+",
            "abcdefghij-matching",
            "abc name:🌏",
            "parent",
            "abcd ext:jpg",
            "absent",
        ] {
            let q = Query::parse(literal, 0).unwrap();
            let mut actual = Vec::new();
            reader
                .visit(&q, &|| false, |hit| {
                    actual.push(hit.path);
                    Ok(true)
                })
                .unwrap();
            let mut expected: Vec<_> = names
                .iter()
                .filter(|&&name| {
                    name != "deleted-abcd"
                        && q.matches(&Entry {
                            path: name.into(),
                            ..Default::default()
                        })
                })
                .copied()
                .collect();
            actual.sort();
            expected.sort();
            assert_eq!(actual, expected, "{literal}");
        }
        let q = Query::parse("abcd", 0).unwrap();
        let mut seen = 0;
        reader
            .visit(&q, &|| false, |entry| {
                assert!(q.matches(&entry));
                seen += 1;
                Ok(false)
            })
            .unwrap();
        assert_eq!(seen, 1);
        assert_eq!(reader.visit(&q, &|| true, |_| panic!()), Err("Cancelled."));
    }
}

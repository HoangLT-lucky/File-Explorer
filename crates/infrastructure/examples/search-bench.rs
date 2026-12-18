//! Synthetic records. Pass --catalog to include SQLite, reconciliation and reader startup.
use explorer_application::search::{Entry, Query};
use explorer_infrastructure::search::{Catalog, Projection};
use std::{fs, time::Instant};
const NOW: u64 = 1_800_000_000;
fn row(i: u64) -> Entry {
    let (stem, ext, camera) = match i % 4 {
        0 => ("holiday", "raf", "Sony"),
        1 => ("studio", "jpg", "Canon"),
        2 => ("notes", "txt", ""),
        _ => ("video", "mp4", ""),
    };
    Entry {
        path: format!("album-{}/{stem}-{i:08}.{ext}", i / 500),
        camera: camera.into(),
        size: (i * 13007) % 250_000_000,
        modified: Some(NOW - (i % 365) * 86400),
        rating: (i % 6) as u8,
        tags: if i.is_multiple_of(10) {
            "travel".into()
        } else {
            String::new()
        },
        metadata: "local".into(),
        incomplete: false,
        content: if i % 4 == 2 {
            "conference schedule".into()
        } else {
            String::new()
        },
    }
}
fn main() {
    explorer_infrastructure::logging::init("debug").unwrap();
    let n: u64 = std::env::args()
        .nth(1)
        .map_or(100_000, |a| a.parse().unwrap());
    assert!(matches!(n, 100_000 | 1_000_000 | 2_000_000 | 10_000_000));
    let dir = tempfile::tempdir_in("target").unwrap();
    let full = std::env::args().any(|a| a == "--catalog");
    let catalog = Catalog::new(dir.path(), b"fixture", b"v1");
    let refresh = |updated: bool| {
        catalog
            .refresh(false, &|| false, |work| {
                for i in 0..n {
                    let mut item = row(i);
                    let changed = updated && i == 0;
                    if changed {
                        item.tags = "updated".into();
                    }
                    let stamp = format!(
                        "id={i}/size={}/modified={:?}/changed={changed}",
                        item.size, item.modified
                    );
                    work.observe(item, &stamp, |_| Ok(()))?;
                }
                Ok(0)
            })
            .unwrap()
    };
    let start = Instant::now();
    let index = if full {
        let snapshot = refresh(false);
        assert_eq!(snapshot.changed, n);
        snapshot.index
    } else {
        let projection = Projection::open(dir.path(), true).unwrap();
        let writer = projection.writer().unwrap();
        for i in 0..n {
            writer.add(&row(i)).unwrap();
        }
        writer.commit().unwrap();
        projection
    };
    let reader = index.reader().unwrap();
    assert_eq!(reader.count(), n);
    let elapsed = start.elapsed().as_secs_f64();
    fn total_bytes(path: &std::path::Path) -> u64 {
        fs::read_dir(path)
            .unwrap()
            .map(|item| {
                let item = item.unwrap();
                if item.file_type().unwrap().is_dir() {
                    total_bytes(&item.path())
                } else {
                    item.metadata().unwrap().len()
                }
            })
            .sum()
    }
    let bytes = total_bytes(dir.path());
    let mut samples = Vec::new();
    let mut queries = Vec::new();
    for text in [
        "ext:raf",
        "type:image size:>100MB rating:>=4",
        "name:holiday",
        "name:00001234",
        "name:no-such-file",
        "fuzzy:holidy",
        "camera:Sony modified:last30days",
        "content:schedule",
    ] {
        let mut times = Vec::new();
        for rep in 0..35 {
            let start = Instant::now();
            let q = Query::parse(text, NOW).unwrap();
            let mut count = 0;
            let loaded;
            let opened;
            let search = if full {
                loaded = catalog.read().unwrap();
                opened = loaded.index.reader().unwrap();
                &opened
            } else {
                &reader
            };
            search
                .visit(&q, &|| false, |_| {
                    count += 1;
                    Ok(count < 50)
                })
                .unwrap();
            let ms = start.elapsed().as_secs_f64() * 1000.;
            assert_eq!(
                count,
                match text {
                    "name:00001234" => 1,
                    "name:no-such-file" => 0,
                    _ => 50,
                }
            );
            if rep < 5 {
                continue;
            }
            samples.push(ms);
            times.push(ms);
        }
        times.sort_by(f64::total_cmp);
        queries.push(serde_json::json!({"q":text,"median_ms":(times[14]+times[15])/2.,"p95_ms":times[28],"max_ms":times[29]}));
    }
    samples.sort_by(f64::total_cmp);
    let half = samples.len() / 2;
    let p95 = (samples.len() * 95).div_ceil(100) - 1;
    let start = Instant::now();
    let mut e = row(0);
    let updated;
    let next = if full {
        updated = refresh(true);
        assert_eq!(updated.changed, 1);
        updated.index.reader().unwrap()
    } else {
        let writer = index.writer().unwrap();
        writer.remove(&e.path);
        e.tags = "updated".into();
        writer.add(&e).unwrap();
        writer.commit().unwrap();
        index.reader().unwrap()
    };
    assert_eq!(next.count(), n);
    let mut hits = 0;
    next.visit(
        &Query::parse("tag:updated", NOW).unwrap(),
        &|| false,
        |hit| {
            assert_eq!(hit.path, e.path);
            hits += 1;
            Ok(true)
        },
    )
    .unwrap();
    assert_eq!(hits, 1);
    println!(
        "{}",
        serde_json::json!({"catalog":full,"entries":n,"index_seconds":elapsed,"index_bytes":bytes,
        "update_ms":start.elapsed().as_secs_f64()*1000.,"median_ms":(samples[half-1]+samples[half])/2.,"p95_ms":samples[p95],"queries":queries})
    );
}

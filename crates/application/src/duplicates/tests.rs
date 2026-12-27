use super::*;
use std::{cell::Cell, io::Cursor};

#[derive(Default)]
struct Fixture {
    bytes: Vec<Vec<u8>>,
    images: Vec<Photo>,
    changed: Cell<bool>,
}
impl Source for Fixture {
    type Reader = Cursor<Vec<u8>>;
    fn open(&self, file: &File) -> Result<Self::Reader> {
        Ok(Cursor::new(self.bytes[file.id.file as usize].clone()))
    }
    fn check(&self, _: &File) -> Result<()> {
        if self.changed.get() {
            Err(CHANGED)
        } else {
            Ok(())
        }
    }
    fn photo(&self, file: &File, _: &dyn Fn() -> bool) -> Result<Option<Photo>> {
        Ok(self.images.get(file.id.file as usize).cloned())
    }
}
impl Fixture {
    fn files(&self) -> Vec<File> {
        self.bytes
            .iter()
            .enumerate()
            .map(|(i, data)| File {
                path: format!("dir/{i}.jpg"),
                id: ObjectId {
                    volume: 1,
                    file: i as u128,
                },
                parent: ObjectId {
                    volume: 1,
                    file: 99,
                },
                size: data.len() as u64,
                created: None,
                modified: Timestamp {
                    seconds: i as i64,
                    nanos: 0,
                },
                links: Some(1),
                read_only: false,
            })
            .collect()
    }
    fn run(&self, threshold: u32) -> Report {
        scan(
            self,
            self.files(),
            Some(threshold),
            &Rules::default(),
            &|| false,
            &|_| {},
        )
        .unwrap()
    }
}
#[test]
fn stages_prune_unique_sizes_and_ends_then_compare_interior_and_empty_files() {
    let mut data = vec![vec![1; 100000]; 4];
    data[0][49999] = 2;
    data[1][99999] = 3;
    data.extend([vec![], vec![], vec![7]]);
    let f = Fixture {
        bytes: data,
        ..Default::default()
    };
    let result = f.run(6);
    assert_eq!((result.sampled, result.hashed), (6, 5));
    assert_eq!(result.groups.len(), 2);
    assert_eq!(result.groups[0].members, [3, 2]);
    assert_eq!(result.groups[1].members, [5, 4]);
    assert!(result.revalidate(&f, 1, 0, 1, &|| false).is_ok());
}
#[test]
fn injected_full_digest_collision_splits_bucket_by_actual_bytes() {
    let f = Fixture {
        bytes: vec![vec![0], vec![1], vec![1], vec![0], vec![2]],
        ..Default::default()
    };
    let mut report = Report {
        files: f.files(),
        ..Default::default()
    };
    let bucket = vec![0, 1, 2, 3, 4];
    for &i in &bucket {
        report.hashes.insert(i, blake3::hash(b"forced collision"));
    }
    report
        .verify(&f, bucket, &mut HashSet::new(), &|| false)
        .unwrap();
    assert_eq!(report.groups.len(), 2);
    assert_eq!(report.groups[0].members, [0, 3]);
    assert_eq!(report.groups[1].members, [1, 2]);
    assert!(report.revalidate(&f, 0, 0, 1, &|| false).is_err());
}
#[test]
fn changed_during_hash_or_both_rewritten_with_unchanged_stamps_cannot_pass() {
    let mut f = Fixture {
        bytes: vec![vec![0; BLOCK + 1]; 2],
        ..Default::default()
    };
    let result = f.run(5);
    f.bytes[1][BLOCK] = 1;
    assert!(result.revalidate(&f, 0, 0, 1, &|| false).is_err());
    f.bytes[0][BLOCK] = 1;
    assert!(result.revalidate(&f, 0, 0, 1, &|| false).is_err());
    let count = Cell::new(0);
    let r = scan(
        &f,
        f.files(),
        None,
        &Rules::default(),
        &|| {
            count.set(count.get() + 1);
            if count.get() == 6 {
                f.changed.set(true);
            }
            false
        },
        &|_| {},
    )
    .unwrap();
    assert!(r.groups.is_empty());
    assert_eq!(r.skipped, 2);
    assert!(scan(&f, f.files(), None, &Rules::default(), &|| true, &|_| {}).is_err());
}
#[test]
fn photo_radius_is_inclusive_non_transitive_and_never_authorizes_trash() {
    let f = Fixture {
        bytes: vec![vec![0], vec![1], vec![2], vec![3]],
        images: [0, 1, 3, 0]
            .into_iter()
            .enumerate()
            .map(|(i, hash)| Photo {
                width: 10,
                height: 10,
                hash,
                color: if i == 3 { [255; 3] } else { [0; 3] },
            })
            .collect(),
        ..Default::default()
    };
    assert_eq!(f.run(0).groups.len(), 0);
    let report = f.run(1);
    assert_eq!(report.groups.len(), 2);
    assert_eq!(report.groups[0].distance, Some(1));
    assert_eq!(f.run(2).groups.len(), 3);
    assert!(report.revalidate(&f, 0, 0, 1, &|| false).is_err());
    assert!(
        scan(
            &f,
            f.files(),
            Some(17),
            &Rules::default(),
            &|| false,
            &|_| {}
        )
        .is_err()
    );
}
#[test]
fn perceptual_hash_survives_resampling_and_exposure_shift() {
    let gradient = |scale: usize, offset: u8| {
        Photo::from_pixels(
            9,
            8,
            9 * scale,
            8 * scale,
            (0..72 * scale * scale).map(|i| [offset + ((i / scale) % 9) as u8 * 20; 3]),
        )
        .unwrap()
    };
    assert_eq!(gradient(1, 0).hash, gradient(4, 10).hash);
    let reversed =
        Photo::from_pixels(9, 8, 9, 8, (0..72).map(|i| [240 - (i % 9) * 20; 3])).unwrap();
    assert_eq!((gradient(1, 0).hash ^ reversed.hash).count_ones(), 64);
}
#[test]
fn keep_rules_are_lexicographic_and_deterministic() {
    let f = Fixture {
        bytes: vec![vec![0]; 2],
        ..Default::default()
    };
    let mut files = f.files();
    files[0].path = "archive/old.nef".into();
    let [a, b] = &files[..] else { unreachable!() };
    let big = Photo {
        width: 1200,
        height: 800,
        hash: 0,
        color: [1; 3],
    };
    let mut rules = Rules::default();
    assert!(rules.rank(a, None) < rules.rank(b, None));
    rules.oldest = true;
    assert!(rules.rank(a, None) > rules.rank(b, None));
    rules.resolution = true;
    assert!(rules.rank(a, None) < rules.rank(b, Some(&big)));
    rules.format = "NEF".into();
    assert!(rules.rank(a, None) > rules.rank(b, Some(&big)));
    rules.folder = "dir".into();
    assert!(rules.rank(a, None) < rules.rank(b, Some(&big)));
}

#[test]
fn cancellation_interrupts_streaming_and_comparison_before_publication() {
    let f = Fixture {
        bytes: vec![vec![9; 3 * BLOCK]; 2],
        ..Default::default()
    };
    let files = f.files();
    let calls = Cell::new(0);
    let stop = || {
        calls.set(calls.get() + 1);
        calls.get() > 1
    };
    assert_eq!(fingerprint(&f, &files[0], false, &stop), Err(CANCELLED));
    calls.set(0);
    assert_eq!(equal(&f, &files[0], &files[1], None, &stop), Err(CANCELLED));
}
#[test]
fn linked_object_can_be_a_keeper_but_never_a_target() {
    let f = Fixture {
        bytes: vec![vec![1]; 2],
        ..Default::default()
    };
    let mut files = f.files();
    files[0].links = Some(2);
    let mut alias = files[0].clone();
    alias.path = "other/link".into();
    files.push(alias);
    let report = scan(&f, files, None, &Rules::default(), &|| false, &|_| {}).unwrap();
    assert_eq!(report.sampled, 2);
    assert_eq!(report.groups.len(), 2);
    assert_eq!(report.groups[0].kind, Kind::Exact);
    assert_eq!(report.groups[1].kind, Kind::Links);
    assert!(report.revalidate(&f, 0, 0, 1, &|| false).is_ok());
    assert!(report.revalidate(&f, 0, 1, 0, &|| false).is_err());
    assert!(report.revalidate(&f, 1, 0, 1, &|| false).is_err());
}

#[test]
fn preferences_and_swaps_cannot_replace_working_files_with_backups_or_dependencies() {
    let f = Fixture {
        bytes: vec![vec![7]; 4],
        ..Default::default()
    };
    for protected in ["My Backups", "vendor", "site-packages", "third_party"] {
        let mut files = f.files();
        files[0].path = "work/one.txt".into();
        files[1].path = "work/two.txt".into();
        files[2].path = format!("{protected}/copy.txt");
        files[3].path = "temp/draft.tmp".into();
        let rules = Rules {
            folder: protected.into(),
            ..Default::default()
        };
        let report = scan(&f, files, None, &rules, &|| false, &|_| {}).unwrap();
        let members = &report.groups[0].members;
        assert!(report.files[members[0]].path.starts_with("work/"));
        assert!(report.revalidate(&f, 0, 0, 1, &|| false).is_ok());
        let index = members
            .iter()
            .position(|&i| report.files[i].path.starts_with(protected))
            .unwrap();
        assert!(report.revalidate(&f, 0, index, 0, &|| false).is_err());
        assert!(report.revalidate(&f, 0, 0, index, &|| false).is_err());
        let temp = members
            .iter()
            .position(|&i| report.files[i].path == "temp/draft.tmp")
            .unwrap();
        assert!(report.revalidate(&f, 0, temp, 0, &|| false).is_err());
    }
}

#[test]
fn both_scanned_digests_are_required_to_revalidate_an_exact_pair() {
    let f = Fixture {
        bytes: vec![vec![1, 2]; 2],
        ..Default::default()
    };
    let mut report = f.run(1);
    let left = report.groups[0].members[0];
    report.hashes.remove(&left);
    assert!(report.revalidate(&f, 0, 0, 1, &|| false).is_err());
}

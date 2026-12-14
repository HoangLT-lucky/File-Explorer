//! Bind archive capability to one live folder snapshot. No passwords retained in the session.
use crate::{
    api_error,
    browsing::BrowseState,
    duplicates::{Context, Service, scoped},
    operations::Operations,
    thumbnails::ThumbnailResources,
};
use explorer_application::{
    archives::*, filesystem::FilesystemEngine, preview::Content, validate_request,
};
use explorer_contracts::{
    ApiError, ArchiveAction, ArchiveEntry, ArchiveFormat, ArchiveLimits, ArchivePage,
    ArchiveRequest,
};
use explorer_platform::{
    archives::{Format, Input, Job},
    preview, to_path,
};
use std::{
    io::{Read, Seek},
    sync::Arc,
    time::{Duration, Instant},
};
use tauri::{State, WebviewWindow, ipc::Channel};

pub(crate) struct Session {
    owner: String,
    snapshot: u64,
    id: String,
    created: Instant,
    source: Input,
    tree: Catalog,
    limits: Limits,
}
fn limits(l: ArchiveLimits) -> Limits {
    Limits {
        entries: l.entries,
        depth: l.depth,
        ratio: l.ratio.into(),
        seconds: l.seconds.into(),
        member: u64::from(l.member_mib) * MIB,
        total: u64::from(l.total_mib) * MIB,
    }
}
fn source(engine: &FilesystemEngine, snapshot: u64, index: usize) -> Result<Input> {
    let item = engine
        .page_at(snapshot, index, 1)
        .map_err(|_| CHANGED)?
        .entries
        .into_iter()
        .next()
        .ok_or(CHANGED)?;
    let name = to_path(&item.name)
        .map_err(|_| CHANGED)?
        .into_os_string()
        .into_string()
        .map_err(|_| UNSAFE)?;
    leaf(&name)?;
    Ok(Input {
        name,
        meta: item.metadata.map_err(|_| CHANGED)?,
    })
}
impl Session {
    fn page(&self, parent: String, offset: usize) -> Result<ArchivePage> {
        let mut page = ArchivePage {
            scan: self.id.clone(),
            offset,
            total: self.tree.total.to_string(),
            ..Default::default()
        };
        for (index, (path, item)) in self.tree.children(&parent)?.enumerate() {
            page.count += 1;
            if index >= offset && page.entries.len() < 64 {
                page.entries.push(ArchiveEntry {
                    path: path.clone(),
                    bytes: item.size.to_string(),
                    directory: item.directory,
                });
            }
        }
        if offset > page.count {
            return Err(CHANGED);
        }
        page.parent = parent;
        Ok(page)
    }
    fn preview(
        &self,
        job: &Job<'_>,
        path: String,
        resources: &ThumbnailResources,
        cancel: &dyn Fn() -> bool,
        key: String,
    ) -> Result<ArchivePage> {
        let mut file = job.preview(&self.source, &self.tree, &path)?;
        let mut page = ArchivePage::default();
        let mut sample = Vec::new();
        (&mut file)
            .take(8192)
            .read_to_end(&mut sample)
            .map_err(|_| CHANGED)?;
        file.rewind().map_err(|_| CHANGED)?;
        let ext = path
            .rsplit_once('.')
            .map_or("", |(_, s)| s)
            .to_ascii_lowercase();
        // Keep nested containers and playback opaque. Render only bounded static content.
        if let Ok(provider) = preview::detect(&ext)
            && (matches!(
                provider.capabilities().kind,
                "image" | "pdf" | "text" | "code"
            ) || matches!(ext.as_str(), "csv" | "tsv"))
            && let Ok(content) = provider.generate(&mut explorer_application::preview::Input {
                file: &mut file,
                extension: &ext,
                page: 1,
                cancelled: cancel,
            })
        {
            match content {
                Content::Bitmap { png, .. } => {
                    page.picture = resources.publish(&self.owner, self.snapshot, key, png)
                }
                Content::Text(text) if !text.is_empty() => {
                    page.excerpt = Some(text.chars().take(8192).collect())
                }
                Content::Table(rows) => {
                    page.excerpt = Some(
                        rows.iter()
                            .map(|row| row.join("\t"))
                            .collect::<Vec<_>>()
                            .join("\n")
                            .chars()
                            .take(8192)
                            .collect(),
                    )
                }
                _ => (),
            }
        }
        if cancel() {
            return Err(CHANGED);
        }
        if page.picture.is_none() && page.excerpt.is_none() {
            page.excerpt = Some(if sample.is_empty() {
                "Empty file".into()
            } else if !sample.contains(&0)
                && let Ok(s) = std::str::from_utf8(&sample)
            {
                s.to_string()
            } else {
                sample
                    .chunks(16)
                    .take(32)
                    .map(|line| {
                        line.iter()
                            .map(|b| format!("{b:02x}"))
                            .collect::<Vec<_>>()
                            .join(" ")
                    })
                    .collect::<Vec<_>>()
                    .join("\n")
            });
        }
        Ok(page)
    }
}
#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn archive_management(
    window: WebviewWindow,
    browse: State<'_, Arc<BrowseState>>,
    service: State<'_, Arc<Service>>,
    engine: State<'_, Arc<FilesystemEngine>>,
    operations: State<'_, Arc<Operations>>,
    resources: State<'_, Arc<ThumbnailResources>>,
    request: ArchiveRequest,
    progress: Channel<String>,
) -> std::result::Result<ArchivePage, ApiError> {
    let owner = window.label().to_string();
    validate_request(&owner, request.version, &request.request_id).map_err(api_error)?;
    let engine = engine.inner().clone();
    let operations = operations.inner().clone();
    let resources = resources.inner().clone();
    let id = request.request_id.clone();
    scoped(
        owner,
        browse,
        service,
        request.snapshot,
        request.request_id,
        progress,
        move |Context {
                  owner,
                  snapshot,
                  path,
                  identity,
                  service,
                  cancel,
                  stage,
              }| {
            let root = to_path(&path).map_err(|_| CHANGED)?;
            let mut slot = service.archive.lock().map_err(|_| CHANGED)?;
            let active = |scan: &str| {
                slot.as_ref()
                    .filter(|s| {
                        s.id == scan
                            && s.owner == owner
                            && s.snapshot == snapshot
                            && s.created.elapsed() < Duration::from_secs(1800)
                    })
                    .ok_or(CHANGED)
            };
            let output = |name| ArchivePage {
                output: Some(name),
                ..Default::default()
            };
            match request.action {
                ArchiveAction::Open {
                    index,
                    password,
                    limits: l,
                } => {
                    stage("Checking archive");
                    let limits = limits(l);
                    let source = source(&engine, snapshot, index)?;
                    let job = Job::new(&root, identity, limits, &password, cancel, stage)?;
                    let tree = job.browse(&source)?;
                    let session = Session {
                        owner,
                        snapshot,
                        id,
                        created: Instant::now(),
                        source,
                        tree,
                        limits,
                    };
                    let page = session.page(String::new(), 0)?;
                    *slot = Some(session);
                    Ok(page)
                }
                ArchiveAction::List {
                    scan,
                    parent,
                    offset,
                } => active(&scan)?.page(parent, offset),
                ArchiveAction::Preview {
                    scan,
                    path,
                    password,
                } => {
                    let s = active(&scan)?;
                    let job = Job::new(&root, identity, s.limits, &password, cancel, stage)?;
                    s.preview(&job, path, &resources, cancel, format!("archive-{id}"))
                }
                ArchiveAction::Extract {
                    scan,
                    all,
                    paths,
                    name,
                    both,
                    password,
                } => {
                    if all != paths.is_empty() {
                        return Err("Choose members or explicitly extract all.");
                    }
                    let s = active(&scan)?;
                    operations.archive_access(&root, || {
                        let job = Job::new(&root, identity, s.limits, &password, cancel, stage)?;
                        job.extract(
                            &s.source,
                            &s.tree,
                            (!all).then_some(paths.as_slice()),
                            &name,
                            both,
                        )
                        .map(output)
                    })
                }
                ArchiveAction::Create {
                    indices,
                    name,
                    format,
                    level,
                    both,
                    password,
                    limits: l,
                } => {
                    if indices.is_empty() || indices.len() > 256 {
                        return Err(LIMIT);
                    }
                    let inputs = indices
                        .into_iter()
                        .map(|i| source(&engine, snapshot, i))
                        .collect::<Result<Vec<_>>>()?;
                    let format = match format {
                        ArchiveFormat::Zip => Format::Zip,
                        ArchiveFormat::Tar => Format::Tar,
                        ArchiveFormat::TarGz => Format::TarGz,
                        ArchiveFormat::Gzip => Format::Gzip,
                        ArchiveFormat::Seven => Format::Seven,
                    };
                    operations.archive_access(&root, || {
                        let job = Job::new(&root, identity, limits(l), &password, cancel, stage)?;
                        job.create(inputs, &name, format, level, both).map(output)
                    })
                }
            }
        },
    )
    .await
}

//! The renderer may choose rows, never write paths or a deletion mode.
use super::*;
use explorer_application::{
    cleanup::{ALL, Analysis, CATEGORIES, PAGE, Selection},
    filesystem::FileKind,
};
use explorer_contracts::{
    CleanupAction, CleanupCategory, CleanupItem, CleanupPage, CleanupRequest,
};
use std::{
    collections::HashMap,
    time::{SystemTime, UNIX_EPOCH},
};

const STALE: &str = "Cleanup review expired. Scan this folder again.";
struct Plan {
    id: String,
    created: Instant,
    files: Vec<Selection>,
}
pub(super) struct Review {
    owner: String,
    snapshot: u64,
    scan: String,
    folder: Folder,
    analysis: Analysis,
    plan: Option<Plan>,
}
fn analyze(
    folder: &Folder,
    cancel: &dyn Fn() -> bool,
    stage: &dyn Fn(&str),
) -> ScanResult<Analysis> {
    let mut files = Vec::new();
    let mut empty = Vec::new();
    let mut allocation = HashMap::new();
    let mut bytes = 0;
    let mut skipped = 0;
    stage("Checking files and empty directories");
    skipped += folder.scope.walk_entries(cancel, true, |entry| {
        bytes += entry.entry.path.len();
        if bytes > 32 * 1024 * 1024 || files.len() + empty.len() >= engine::LIMIT {
            return Err("Folder exceeds scan limits. Choose a smaller folder.");
        }
        if entry.metadata().kind == FileKind::Directory {
            if let Some(time) = entry.metadata().modified {
                empty.push((entry.entry.path, time.seconds));
            } else {
                skipped += 1;
            }
        } else if let Ok(file) = entry.snapshot() {
            allocation
                .entry(file.id)
                .or_insert_with(|| entry.allocation());
            files.push(file);
        } else {
            skipped += 1;
        }
        Ok(true)
    })?;
    let mut report = engine::scan(folder, files, None, &Rules::default(), cancel, stage)?;
    report.skipped += skipped;
    folder.scope.check()?;
    let root = folder
        .scope
        .path()
        .to_str()
        .ok_or(CHANGED)?
        .replace(std::path::MAIN_SEPARATOR, "/");
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| CHANGED)?
        .as_secs() as i64;
    Ok(Analysis::new(report, empty, allocation, &root, now))
}
impl Review {
    fn item(&self, i: usize) -> CleanupItem {
        let a = &self.analysis;
        let row = &a.rows[i];
        let (path, size) = match a.report.files.get(i) {
            Some(f) => (f.path.clone(), f.size),
            None => (a.empty[i - a.report.files.len()].0.clone(), 0),
        };
        CleanupItem {
            index: i,
            path,
            bytes: size.to_string(),
            modified: row.modified,
            categories: row.tags[1..].iter().map(|s| s.to_string()).collect(),
            caution: row.caution,
            reason: row.reason.into(),
            selectable: row.selectable,
            keeper: a.keeper(i).map(|file| file.path.clone()),
            picture: None,
            excerpt: None,
        }
    }
    fn list(&self, category: &str, days: u32, offset: usize) -> ScanResult<CleanupPage> {
        if !CATEGORIES.iter().any(|&(key, _)| key == category)
            || days > 36500
            || offset > engine::LIMIT
        {
            return Err("Invalid storage filter.");
        }
        let a = &self.analysis;
        let mut counts = HashMap::new();
        let mut items = Vec::new();
        let mut count = 0;
        for i in a.filtered(days) {
            let row = &a.rows[i];
            for tag in &row.tags {
                *counts.entry(*tag).or_insert(0) += 1;
            }
            if row.tags.contains(&category) {
                if count >= offset && items.len() < PAGE {
                    items.push(self.item(i));
                }
                count += 1;
            }
        }
        let categories = CATEGORIES
            .iter()
            .map(|&(name, advice)| CleanupCategory {
                name: name.into(),
                advice: advice.into(),
                count: *counts.get(name).unwrap_or(&0),
            })
            .collect();
        let estimate = a.estimate(
            a.filtered(days)
                .filter(|&i| !a.rows[i].caution && a.rows[i].tags.contains(&category)),
        );
        Ok(CleanupPage {
            scan: self.scan.clone(),
            files: a.report.files.len(),
            logical: a.logical.to_string(),
            groups: a.groups,
            skipped: a.report.skipped,
            categories,
            items,
            count,
            estimate: estimate.map(|n| n.to_string()),
            ..Default::default()
        })
    }
    fn preview(
        &self,
        index: usize,
        resources: &ThumbnailResources,
        cancel: &dyn Fn() -> bool,
    ) -> ScanResult<CleanupPage> {
        let file = self.analysis.report.files.get(index).ok_or(STALE)?;
        let mut item = self.item(index);
        if Folder::image(file)
            && let Ok((png, _, _)) = self.folder.raster(file, cancel)
        {
            item.picture = resources.publish(&self.owner, self.snapshot, token(), png);
        }
        if item.picture.is_none() {
            item.excerpt = Some(self.folder.excerpt(file)?);
        }
        self.folder.check(file)?;
        Ok(CleanupPage {
            items: vec![item],
            ..Default::default()
        })
    }
    fn prepare(&mut self, indices: &[usize], cancel: &dyn Fn() -> bool) -> ScanResult<CleanupPage> {
        self.plan = None;
        let files = self.analysis.plan(&self.folder, indices, cancel)?;
        let mut items = Vec::new();
        for &index in indices {
            if cancel() {
                return Err(STALE);
            }
            let mut item = self.item(index);
            item.excerpt = Some(self.folder.excerpt(&self.analysis.report.files[index])?);
            items.push(item);
        }
        let estimate = self.analysis.estimate(indices.iter().copied());
        let id = token();
        self.plan = Some(Plan {
            id: id.clone(),
            created: Instant::now(),
            files,
        });
        Ok(CleanupPage {
            scan: self.scan.clone(),
            items,
            estimate: estimate.map(|n| n.to_string()),
            proposal: Some(id),
            ..Default::default()
        })
    }
    fn execute(
        &mut self,
        proposal: &str,
        confirmation: &str,
        caution: bool,
        ops: &Operations,
        cancel: &dyn Fn() -> bool,
    ) -> ScanResult<CleanupPage> {
        let plan = self.plan.take().ok_or(STALE)?;
        if plan.id != proposal
            || confirmation != "TRASH"
            || plan.created.elapsed() > Duration::from_secs(600)
            || cancel()
            || (!caution
                && plan
                    .files
                    .iter()
                    .any(|s| self.analysis.rows[s.index].caution))
        {
            return Err(STALE);
        }
        // Reject stale batches before the first move, then recheck each stream
        // again inside the journaled operation immediately before native Trash.
        for selection in &plan.files {
            self.folder
                .check(&self.analysis.report.files[selection.index])?;
            if let Some(keeper) = self.analysis.keeper(selection.index) {
                self.folder.check(keeper)?;
            }
        }
        let mut result = CleanupPage::default();
        for selection in &plan.files {
            let file = &self.analysis.report.files[selection.index];
            let path = self.folder.scope.path().join(&file.path);
            if cancel()
                || ops
                    .trash_verified(&self.owner, path, file.id, "cleanup", &|| {
                        self.analysis
                            .verify(&self.folder, selection, cancel)
                            .map_err(std::io::Error::other)
                    })
                    .is_err()
            {
                result.stopped = true;
                break;
            }
            result.moved += 1;
        }
        Ok(result)
    }
}

#[tauri::command]
pub async fn storage_cleanup(
    window: WebviewWindow,
    browse: State<'_, Arc<BrowseState>>,
    service: State<'_, Arc<Service>>,
    operations: State<'_, Arc<Operations>>,
    resources: State<'_, Arc<ThumbnailResources>>,
    request: CleanupRequest,
    progress: Channel<String>,
) -> Result<CleanupPage, ApiError> {
    let owner = window.label().to_owned();
    validate_request(&owner, request.version, &request.request_id).map_err(api_error)?;
    let ops = operations.inner().clone();
    let resources = resources.inner().clone();
    scoped(
        owner,
        browse,
        service,
        request.snapshot,
        request.request_id,
        progress,
        move |ctx| {
            let mut slot = ctx.service.cleanup.lock().map_err(|_| STALE)?;
            let action = request.action;
            if let CleanupAction::Scan { exclusions } = action {
                *slot = None;
                let path = to_path(&ctx.path).map_err(|_| CHANGED)?;
                let folder = Folder::new(Scope::for_cleanup(
                    &path,
                    ctx.identity,
                    Policy::new(exclusions, false)?,
                )?);
                let analysis = analyze(&folder, ctx.cancel, ctx.stage)?;
                return slot
                    .insert(Review {
                        owner: ctx.owner,
                        snapshot: ctx.snapshot,
                        scan: token(),
                        analysis,
                        folder,
                        plan: None,
                    })
                    .list(ALL, 0, 0);
            }
            let review = slot
                .as_mut()
                .filter(|r| r.owner == ctx.owner && r.snapshot == ctx.snapshot)
                .ok_or(STALE)?;
            review.folder.scope.check()?;
            if !matches!(action, CleanupAction::Trash { .. }) {
                review.plan = None;
            }
            match action {
                CleanupAction::List {
                    scan,
                    category,
                    days,
                    offset,
                } if scan == review.scan => review.list(&category, days, offset),
                CleanupAction::Preview { scan, index } if scan == review.scan => {
                    review.preview(index, &resources, ctx.cancel)
                }
                CleanupAction::Plan { scan, indices } if scan == review.scan => {
                    review.prepare(&indices, ctx.cancel)
                }
                CleanupAction::Trash {
                    scan,
                    proposal,
                    confirmation,
                    caution,
                } if scan == review.scan => {
                    let result =
                        review.execute(&proposal, &confirmation, caution, &ops, ctx.cancel);
                    *slot = None;
                    result
                }
                _ => Err(STALE),
            }
        },
    )
    .await
}

#[cfg(test)]
mod tests;

//! The renderer may choose rows, never write paths or a deletion mode.
use super::*;
use explorer_application::{
    cleanup::{ALL, Analysis, PAGE, Selection},
    filesystem::FileKind,
};
use explorer_contracts::{
    CleanupAction, CleanupCategory, CleanupExecution, CleanupItem, CleanupMode, CleanupOutcome,
    CleanupPage, CleanupRequest, CleanupResult, CleanupRisk, CleanupSort, CleanupView,
};
use explorer_infrastructure::cleanup_rules;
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
    activity: ActivityProbe,
    owner: String,
    snapshot: u64,
    scan: String,
    folder: Folder,
    analysis: Analysis,
    plan: Option<Plan>,
}
fn set_paused(
    service: &Service,
    owner: &str,
    id: &str,
    snapshot: u64,
    paused: bool,
) -> ScanResult<()> {
    let active = service.active.lock().map_err(|_| STALE)?;
    let (scope, flag) = active
        .as_ref()
        .filter(|j| j.owner == owner && j.id == id && !j.stop.load(Ordering::Acquire))
        .and_then(|j| j.cleanup_pause.as_ref())
        .ok_or(STALE)?;
    if *scope != snapshot {
        return Err(STALE);
    }
    flag.store(paused, Ordering::Release);
    Ok(())
}

fn checkpoint(paused: &AtomicBool, cancelled: &dyn Fn() -> bool) -> bool {
    while paused.load(Ordering::Acquire) {
        if cancelled() {
            return true;
        }
        std::thread::sleep(Duration::from_millis(40));
    }
    cancelled()
}

fn analyze(
    mode: CleanupMode,
    folder: &Folder,
    cancel: &dyn Fn() -> bool,
    stage: &dyn Fn(&str),
    index: Option<&crate::usage_index::Generation>,
) -> ScanResult<Analysis> {
    cleanup_rules::bundled()?;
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
    let minimum = match mode {
        CleanupMode::Custom {
            minimum_mib: n @ 1..=1_048_576,
        } => u64::from(n) << 20,
        CleanupMode::Custom { .. } => return Err("Choose a minimum between 1 and 1048576 MiB."),
        _ => 0,
    };
    let mut files = Vec::new();
    let mut scanned = 0usize;
    let mut candidates = 0usize;
    let mut categories = std::collections::BTreeMap::new();
    let mut last = Instant::now();
    let mut directories = Vec::new();
    let mut allocation = HashMap::new();
    let mut bytes = 0;
    let mut skipped = 0;
    stage("Checking files and directory metadata");
    let index = index.filter(|g| g.available());
    let lookup = |path: &explorer_application::platform::NativePath,
                  meta: &explorer_application::filesystem::FsMetadata| {
        index?.names(path, meta, cancel)
    };
    let inaccessible = folder.scope.walk_cleanup(cancel, Some(&lookup), |entry| {
        bytes += entry.entry.path.len();
        if bytes > 32 * 1024 * 1024 || files.len() + directories.len() >= engine::LIMIT {
            return Err("Folder exceeds scan limits. Choose a smaller folder.");
        }
        if entry.metadata().kind == FileKind::Directory {
            if minimum > 0 {
                return Ok(true);
            }
            if let Some(time) = entry.metadata().modified {
                directories.push((entry.entry.path, time.seconds));
            } else {
                skipped += 1;
            }
        } else if let Ok(file) = entry.snapshot() {
            scanned += 1;
            if file.size >= minimum {
                let tags = explorer_application::cleanup::rules::classify(&root, &file, now);
                for &tag in &tags[1..] {
                    *categories.entry(tag).or_insert(0usize) += 1;
                }
                if tags.len() > 1 {
                    candidates += 1;
                }
                allocation
                    .entry(file.id)
                    .or_insert_with(|| entry.allocation());
                files.push(file);
            }
            if scanned == 1 || last.elapsed() >= Duration::from_millis(150) {
                let mut top: Vec<_> = categories.iter().collect();
                top.sort_by_key(|&(_, &count)| std::cmp::Reverse(count));
                let summary = top
                    .into_iter()
                    .take(3)
                    .map(|(tag, count)| format!(" · {tag} {count}"))
                    .collect::<String>();
                stage(&format!(
                    "Checking files · {scanned} scanned · {candidates} category matches{summary}"
                ));
                last = Instant::now();
            }
        } else {
            skipped += 1;
        }
        Ok(true)
    })?;
    skipped += inaccessible;
    let progress = |name: &str| {
        stage(&format!(
            "{name} · {scanned} scanned · {candidates} category matches · {skipped} skipped"
        ))
    };
    if cancel() {
        return Err("Cancelled.");
    }
    // Keep protected metadata out of the duplicate engine, including as keepers.
    let (files, metadata): (Vec<_>, Vec<_>) = files
        .into_iter()
        .partition(|f| !explorer_application::cleanup::general::metadata_only(&root, f));
    let mut report = if matches!(mode, CleanupMode::Quick) {
        Report::inventory(files)
    } else {
        engine::scan(folder, files, None, &Rules::default(), cancel, &progress)?
    };
    report.files.extend(metadata);
    progress("Preparing results");
    if cancel() {
        return Err("Cancelled.");
    }
    report.skipped += skipped;
    folder.scope.check()?;
    let mut analysis = Analysis::new(report, directories, allocation, &root, now);
    for row in &mut analysis.rows {
        if row.selectable
            && (matches!(mode, CleanupMode::Quick)
                || (matches!(mode, CleanupMode::Safe) && row.caution))
        {
            row.selectable = false;
            row.reason = if matches!(mode, CleanupMode::Quick) {
                "Inventory only. Run Deep to verify contents"
            } else {
                "Safe mode excludes caution items"
            };
        }
    }
    if let Err(reason) = folder.scope.check_removal_root() {
        for row in &mut analysis.rows {
            row.selectable = false;
            row.caution = true;
            row.reason = reason;
        }
    }
    if cancel() {
        return Err("Cancelled.");
    }
    if matches!(mode, CleanupMode::Recovery) {
        stage("Checking eligibility and ranking recovery options");
        let mut checked = 0usize;
        analysis.rank_recovery(
            |file, keeper| {
                checked += 1;
                if last.elapsed() >= Duration::from_millis(200) {
                    stage(&format!("Checking recovery options · {checked} files"));
                    last = Instant::now();
                }
                folder.scope.check_removal(file)?;
                if let Some(keeper) = keeper {
                    folder.check(keeper)?;
                }
                Ok(())
            },
            cancel,
        )?;
    }
    Ok(analysis)
}
impl Review {
    fn item(&self, i: usize) -> CleanupItem {
        let a = &self.analysis;
        let row = &a.rows[i];
        let (path, size) = match a.report.files.get(i) {
            Some(f) => (f.path.clone(), f.size),
            None => (a.directories[i - a.report.files.len()].0.clone(), 0),
        };
        CleanupItem {
            index: i,
            path,
            bytes: size.to_string(),
            allocated: row.allocation.map(|n| n.to_string()),
            modified: row.modified,
            categories: row.tags[1..].iter().map(|s| s.to_string()).collect(),
            caution: row.caution,
            reason: row.reason.into(),
            selectable: row.selectable,
            keeper: a.keeper(i).map(|file| file.path.clone()),
            picture: None,
            excerpt: None,
            recovery: a
                .recovery_factors(i)
                .map(|f| explorer_contracts::RecoveryFactors {
                    rebuild: f.rebuild.into(),
                    impact: f.impact.into(),
                    verification_bytes: f.verification_bytes.to_string(),
                }),
        }
    }
    fn list(&self, category: &str, days: u32, offset: usize) -> ScanResult<CleanupPage> {
        self.query(category, days, offset, CleanupView::default())
    }
    fn query(
        &self,
        category: &str,
        days: u32,
        offset: usize,
        view: CleanupView,
    ) -> ScanResult<CleanupPage> {
        let catalog = cleanup_rules::bundled()?;
        if !catalog.iter().any(|rule| rule.name == category)
            || days > 36500
            || offset > engine::LIMIT
            || view.minimum_mib > 1048576
            || view.path_contains.len() > 512
        {
            return Err("Invalid storage filter.");
        }
        let a = &self.analysis;
        let mut counts = HashMap::new();
        let path = |i: usize| {
            a.report.files.get(i).map_or_else(
                || a.directories[i - a.report.files.len()].0.as_str(),
                |f| f.path.as_str(),
            )
        };
        let size = |i: usize| a.report.files.get(i).map_or(0, |f| f.size);
        let needle = view.path_contains.trim().to_lowercase();
        let mut matches = Vec::new();
        for i in a.filtered(days) {
            let row = &a.rows[i];
            let include = match view.risk {
                CleanupRisk::All => true,
                CleanupRisk::Verified => row.selectable && !row.caution && a.keeper(i).is_some(),
                CleanupRisk::Caution => row.caution && row.selectable,
                CleanupRisk::Protected => !row.selectable,
            };
            if !include
                || size(i) < (u64::from(view.minimum_mib) << 20)
                || (!needle.is_empty() && !path(i).to_lowercase().contains(&needle))
            {
                continue;
            }
            for tag in &row.tags {
                *counts.entry(*tag).or_insert(0) += 1;
            }
            if row.tags.contains(&category) {
                matches.push(i);
            }
        }
        match view.sort {
            CleanupSort::Largest => {}
            CleanupSort::Smallest => matches.sort_by_key(|&i| size(i)),
            CleanupSort::Name => matches.sort_by(|&i, &j| path(i).cmp(path(j))),
            CleanupSort::Oldest => matches.sort_by_key(|&i| a.rows[i].modified),
            CleanupSort::Newest => matches.sort_by_key(|&i| std::cmp::Reverse(a.rows[i].modified)),
        }
        let count = matches.len();
        let items = matches
            .iter()
            .skip(offset)
            .take(PAGE)
            .map(|&i| self.item(i))
            .collect();
        let categories = catalog
            .iter()
            .map(|rule| CleanupCategory {
                name: rule.name.into(),
                advice: rule.advice.clone(),
                count: *counts.get(rule.name).unwrap_or(&0),
            })
            .collect();
        let estimate = a.estimate(matches.into_iter().filter(|&i| !a.rows[i].caution));
        let activity = (self.activity)();
        Ok(CleanupPage {
            activity: Some(explorer_contracts::CleanupActivity {
                processes: activity.processes,
                disk_bytes_per_second: activity.disk_bytes_per_second.map(|n| n.to_string()),
                build: activity.build,
                render: activity.render,
                editor: activity.editor,
                deferred: activity.check().err().map(str::to_owned),
            }),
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
        if self.analysis.rows[index].metadata_only {
            item.excerpt = Some("Protected data. Content preview is disabled.".into());
            return Ok(CleanupPage {
                items: vec![item],
                ..Default::default()
            });
        }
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
        cleanup_rules::bundled()?;
        if indices.len() > explorer_application::cleanup::MAX_PLAN {
            return Err(STALE);
        }
        (self.activity)().check()?;
        for &i in indices {
            if cancel() {
                return Err(STALE);
            }
            self.folder
                .scope
                .check_removal(self.analysis.report.files.get(i).ok_or(STALE)?)?;
        }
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
        cleanup_rules::bundled()?;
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
        (self.activity)().check()?;
        // Reject stale batches before the first move, then recheck each stream
        // again inside the journaled operation immediately before native Trash.
        for selection in &plan.files {
            if cancel() {
                return Err(STALE);
            }
            self.folder
                .scope
                .check_removal(&self.analysis.report.files[selection.index])?;
            if let Some(keeper) = self.analysis.keeper(selection.index) {
                self.folder.check(keeper)?;
            }
        }
        use explorer_application::operations::TrashOutcome;
        let files: Vec<_> = plan
            .files
            .iter()
            .map(|s| &self.analysis.report.files[s.index])
            .collect();
        let batch = ops
            .cleanup_batch(&self.owner, &self.folder.scope, &files, &|i| {
                self.analysis
                    .verify(&self.folder, &plan.files[i], cancel)
                    .and_then(|_| check_before_trash(self.activity, cancel))
                    .map_err(std::io::Error::other)
            })
            .map_err(|_| "Could not start cleanup. Check the journal and scan again.")?;
        let moved = batch
            .outcomes
            .iter()
            .filter(|s| **s == TrashOutcome::Moved)
            .count();
        let results = files
            .iter()
            .zip(batch.outcomes)
            .map(|(file, outcome)| CleanupResult {
                path: file.path.clone(),
                outcome: match outcome {
                    TrashOutcome::Moved => CleanupOutcome::Moved,
                    TrashOutcome::Uncertain => CleanupOutcome::Uncertain,
                    TrashOutcome::Blocked => CleanupOutcome::Blocked,
                    TrashOutcome::NotStarted => CleanupOutcome::NotStarted,
                },
            })
            .collect();
        let result = CleanupPage {
            moved,
            stopped: batch.journal_incomplete || moved != files.len(),
            execution: Some(CleanupExecution {
                results,
                journal_incomplete: batch.journal_incomplete,
            }),
            ..Default::default()
        };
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
    if let CleanupAction::Pause { paused } = request.action {
        let snapshot = request
            .snapshot
            .parse()
            .map_err(|_| api_error(AppError::InvalidRequest))?;
        set_paused(&service, &owner, &request.request_id, snapshot, paused)
            .map_err(|_| api_error(AppError::InvalidRequest))?;
        return Ok(CleanupPage::default());
    }
    use tauri::Manager;
    let index = window.state::<crate::usage::UsageState>().index.clone();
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
            if let CleanupAction::Scan { exclusions, mode } = action {
                *slot = None;
                let path = to_path(&ctx.path).map_err(|_| CHANGED)?;
                let folder = Folder::new(Scope::for_cleanup(
                    &path,
                    ctx.identity,
                    Policy::new(exclusions, false)?,
                )?);
                let generation = index.snapshot();
                let locked = generation.as_ref().and_then(|g| g.try_lock().ok());
                let paused = Arc::new(AtomicBool::new(false));
                ctx.service
                    .active
                    .lock()
                    .map_err(|_| STALE)?
                    .as_mut()
                    .ok_or(STALE)?
                    .cleanup_pause = Some((ctx.snapshot, paused.clone()));
                let cancel = || checkpoint(&paused, ctx.cancel);
                let analysis = analyze(
                    mode.unwrap_or(CleanupMode::Deep),
                    &folder,
                    &cancel,
                    ctx.stage,
                    locked.as_deref(),
                )?;
                return slot
                    .insert(Review {
                        activity: explorer_platform::cleanup_activity::sample,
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
                    view,
                } if scan == review.scan => {
                    review.query(&category, days, offset, view.unwrap_or_default())
                }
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

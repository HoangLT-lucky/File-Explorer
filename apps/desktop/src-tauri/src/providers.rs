//! Snapshot-scoped content authorization and storage failure translation.
use crate::{api_error, browsing::BrowseState, thumbnails::resolve};
use explorer_application::{
    AppError,
    filesystem::{FilesystemEngine, ProviderInfo},
    platform::{PlatformError, PlatformErrorKind},
    validate_request,
};
use explorer_contracts::{ApiError, DownloadRequest, ErrorCode, StorageProvider};
use std::{
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
    time::Duration,
};
use tauri::{State, WebviewWindow};

pub fn describe(info: ProviderInfo) -> StorageProvider {
    let c = info.capabilities;
    StorageProvider {
        label: info.label,
        available: info.available.map(|n| n.to_string()),
        read: c.read,
        write: c.write,
        rename: c.rename,
        delete: c.delete,
        trash: c.trash,
        list: c.list,
        watch: c.watch,
        search: c.search,
        preview: c.preview,
        available_space: c.available_space,
        offline_access: c.offline_access,
    }
}

pub fn failure(error: PlatformError) -> ApiError {
    use PlatformErrorKind::*;
    let (code, message) = match error.kind {
        TimedOut => (
            ErrorCode::TimedOut,
            "Storage did not respond in time. Check the connection and retry.",
        ),
        PermissionDenied => (
            ErrorCode::AuthenticationRequired,
            if cfg!(windows) {
                "Access denied. Check the Security tab in Properties and the share permissions, then retry."
            } else {
                "Access denied. Check folder permissions and System Settings → Privacy & Security → Files and Folders, then retry."
            },
        ),
        AuthenticationRequired => (
            ErrorCode::AuthenticationRequired,
            "Access denied. Check permissions or sign in through the operating system, then retry.",
        ),
        ReadOnly => (
            ErrorCode::ReadOnly,
            "This volume is read-only. Choose a writable destination.",
        ),
        Unsupported | UnsupportedEncoding | InvalidPath => (
            ErrorCode::Unsupported,
            "This provider does not support the requested operation or path.",
        ),
        Syncing => (
            ErrorCode::Syncing,
            "This item is still syncing or online only. Make it available locally and refresh.",
        ),
        Busy => return api_error(AppError::Busy),
        Cancelled => return api_error(AppError::Cancelled),
        _ => (
            ErrorCode::StorageUnavailable,
            "Location unavailable or changed. Reconnect the device or share and retry.",
        ),
    };
    ApiError {
        code,
        message: message.into(),
        retryable: false,
    }
}

pub async fn bounded<T: Send + 'static>(
    limit: Duration,
    cancelled: Arc<AtomicBool>,
    work: impl FnOnce() -> Result<T, ApiError> + Send + 'static,
) -> Result<T, ApiError> {
    // Never release admission here. A blocked syscall still owns its worker and permit.
    match tokio::time::timeout(limit, tauri::async_runtime::spawn_blocking(work)).await {
        Ok(joined) => joined.map_err(|_| api_error(AppError::Internal))?,
        Err(_) => {
            cancelled.store(true, Ordering::Release);
            Err(failure(PlatformError::new(
                PlatformErrorKind::TimedOut,
                "storage",
            )))
        }
    }
}

fn authorize(
    request: &DownloadRequest,
    owner: &str,
    cache: &BrowseState,
    engine: &FilesystemEngine,
) -> Result<(), ApiError> {
    let invalid = || api_error(AppError::InvalidRequest);
    if !request.confirmed || request.index >= 200_000 || request.entry_id.len() > 48 {
        return Err(invalid());
    }
    let id = request.snapshot.parse().map_err(|_| invalid())?;
    let source = resolve(cache, engine, owner, id, request.index).ok_or_else(invalid)?;
    if request.entry_id != format!("{}:{}", id, source.entry.id.ordinal) {
        return Err(invalid());
    }
    engine
        .provider()
        .download(
            &explorer_platform::from_path(&source.root),
            source.root_id,
            &source.entry,
        )
        .map_err(failure)
}

#[tauri::command]
pub async fn download_item(
    window: WebviewWindow,
    engine: State<'_, Arc<FilesystemEngine>>,
    cache: State<'_, Arc<BrowseState>>,
    request: DownloadRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    static BUSY: AtomicBool = AtomicBool::new(false);
    if BUSY.swap(true, Ordering::AcqRel) {
        return Err(api_error(AppError::Busy));
    }
    let owner = window.label().to_owned();
    let cache = cache.inner().clone();
    let engine = engine.inner().clone();
    let result = bounded(Duration::from_secs(90), Arc::default(), move || {
        struct Permit;
        impl Drop for Permit {
            fn drop(&mut self) {
                BUSY.store(false, Ordering::Release);
            }
        }
        let _permit = Permit;
        // A provider may outlive the IPC timeout. Keep its lease until return.
        let _lease = cache
            .2
            .enter()
            .ok_or_else(|| api_error(AppError::Cancelled))?;
        authorize(&request, &owner, &cache, &engine)
    })
    .await;
    result.map_err(|mut e| {
        if matches!(e.code, ErrorCode::TimedOut) {
            e.message =
                "Download may still be in progress. Check sync status before retrying.".into();
        }
        e
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::browsing::BrowseRoot;
    use explorer_application::filesystem::*;
    use explorer_platform::{NativePlatform, from_path};

    #[test]
    fn timeout_releases_caller_and_signals_blocked_work() {
        let token = Arc::new(AtomicBool::new(false));
        let (tx, rx) = std::sync::mpsc::channel();
        let result = tauri::async_runtime::block_on(bounded(
            Duration::from_millis(30),
            token.clone(),
            move || {
                let _ = rx.recv_timeout(Duration::from_secs(3));
                Ok(())
            },
        ));
        assert!(matches!(result.unwrap_err().code, ErrorCode::TimedOut));
        assert!(token.load(Ordering::Acquire));
        let _ = tx.send(());
        assert!(
            tauri::async_runtime::block_on(bounded(Duration::from_secs(2), Arc::default(), || Ok(
                ()
            )))
            .is_ok()
        );
    }

    #[test]
    fn authorization_is_window_entry_and_snapshot_scoped() {
        let tmp = tempfile::tempdir().unwrap();
        let path = from_path(tmp.path());
        std::fs::write(tmp.path().join("test"), b"data").unwrap();
        let native = Arc::new(NativePlatform::default());
        let engine = FilesystemEngine::new(native.clone(), Default::default()).unwrap();
        let scan = engine.start(path.clone(), Default::default()).unwrap();
        while scan.recv_timeout(Duration::from_secs(2)).is_ok() {}
        scan.completion().unwrap().unwrap();
        let cache = BrowseState::default();
        cache.0.lock().unwrap().push_back(BrowseRoot {
            id: scan.id,
            owner: "main".into(),
            identity: native.inspect(&path).unwrap().object_id,
            path,
            provider: None,
            search_watch: Default::default(),
            lease: Default::default(),
        });
        let ordinal = engine.page_at(scan.id, 0, 1).unwrap().entries[0].id.ordinal;
        let mut r = DownloadRequest {
            version: 1,
            request_id: "test".into(),
            index: 0,
            snapshot: scan.id.to_string(),
            entry_id: format!("{}:{ordinal}", scan.id),
            confirmed: false,
        };
        let check = |r: &DownloadRequest, owner: &str| {
            authorize(r, owner, &cache, &engine).unwrap_err().code
        };
        assert!(matches!(check(&r, "main"), ErrorCode::InvalidRequest));
        r.confirmed = true;
        assert!(matches!(check(&r, "other"), ErrorCode::InvalidRequest));
        // Even valid renderer consent cannot download an ordinary local file.
        assert!(matches!(check(&r, "main"), ErrorCode::Unsupported));
        r.entry_id.push('0');
        assert!(matches!(check(&r, "main"), ErrorCode::InvalidRequest));
        r.entry_id.pop();
        engine.release(scan.id);
        assert!(matches!(check(&r, "main"), ErrorCode::InvalidRequest));
    }

    #[test]
    fn storage_errors_are_actionable_without_private_paths_or_auto_retries() {
        for kind in [
            PlatformErrorKind::AuthenticationRequired,
            PlatformErrorKind::PermissionDenied,
            PlatformErrorKind::TimedOut,
            PlatformErrorKind::Unavailable,
            PlatformErrorKind::ReadOnly,
            PlatformErrorKind::Unsupported,
            PlatformErrorKind::Syncing,
        ] {
            let error = failure(PlatformError::new(kind, "sensitive"));
            assert!(!error.message.contains("sensitive"));
            assert!(!error.retryable);
        }
    }
}

//! One bounded owner thread for database/cache I/O, including startup and shutdown.
pub use super::recovery::RecoveryReport;
use super::{Database, recovery::Profile};
use crate::cache::{CacheConfig, CacheManager};
use explorer_domain::storage::{StorageError, StorageResult};
use std::{
    path::PathBuf,
    sync::{
        Arc, Mutex, Weak,
        mpsc::{self, Receiver, SyncSender, TrySendError},
    },
    thread::{self, JoinHandle},
};
pub struct LocalStorage {
    pub database: Database,
    pub caches: CacheManager,
    pub recovery: RecoveryReport,
    profile: Profile,
}
type Work = Box<dyn FnOnce(&mut StorageResult<LocalStorage>) + Send>;
pub struct StorageWorker {
    sender: Mutex<Option<Arc<SyncSender<Work>>>>,
    thread: Mutex<Option<JoinHandle<StorageResult<()>>>>,
}
impl StorageWorker {
    /// Returns immediately; startup failures are delivered through each submitted result.
    pub fn start(data: PathBuf, cache: PathBuf, config: CacheConfig) -> std::io::Result<Self> {
        let (sender, receiver) = mpsc::sync_channel::<Work>(64);
        let thread = thread::Builder::new()
            .name("local-storage".into())
            .spawn(move || {
                let mut storage = (|| {
                    std::fs::create_dir_all(&data).map_err(|_| StorageError::Unavailable)?;
                    std::fs::create_dir_all(&cache).map_err(|_| StorageError::Unavailable)?;
                    let (profile, database, mut recovery) = Profile::begin(&data)?;
                    let caches = CacheManager::open(&cache.join("thumbnails.sqlite3"), config)?;
                    recovery.cache_repairs = caches.disk.stats().corruptions;
                    Ok(LocalStorage {
                        database,
                        caches,
                        recovery,
                        profile,
                    })
                })();
                for work in receiver {
                    work(&mut storage);
                }
                let mut storage = storage?;
                let cleanup = storage.caches.cleanup();
                storage.profile.finish(&storage.database)?;
                cleanup
            })?;
        Ok(Self {
            sender: Mutex::new(Some(Arc::new(sender))),
            thread: Mutex::new(Some(thread)),
        })
    }
    pub fn handle(&self) -> StorageResult<StorageHandle> {
        Ok(StorageHandle {
            sender: Arc::downgrade(
                self.sender
                    .lock()
                    .map_err(|_| StorageError::Unavailable)?
                    .as_ref()
                    .ok_or(StorageError::Unavailable)?,
            ),
        })
    }
    pub fn submit<T: Send + 'static>(
        &self,
        operation: impl FnOnce(&mut LocalStorage) -> StorageResult<T> + Send + 'static,
    ) -> StorageResult<Receiver<StorageResult<T>>> {
        self.handle()?.submit(operation)
    }
    /// Stop admission, drain accepted writes, checkpoint and wait off the UI thread.
    pub fn shutdown(&self) -> StorageResult<()> {
        self.sender
            .lock()
            .map_err(|_| StorageError::Unavailable)?
            .take();
        if let Some(thread) = self
            .thread
            .lock()
            .map_err(|_| StorageError::Unavailable)?
            .take()
        {
            thread.join().map_err(|_| StorageError::Unavailable)??;
        }
        Ok(())
    }
}
impl Drop for StorageWorker {
    fn drop(&mut self) {
        let _ = self.shutdown();
    }
}

/// Cloneable queue admission handle; the worker remains the database owner.
#[derive(Clone)]
pub struct StorageHandle {
    sender: Weak<SyncSender<Work>>,
}
impl StorageHandle {
    /// Queue admission is nonblocking. Receive the reply on a blocking worker, never the UI thread.
    pub fn submit<T: Send + 'static>(
        &self,
        operation: impl FnOnce(&mut LocalStorage) -> StorageResult<T> + Send + 'static,
    ) -> StorageResult<Receiver<StorageResult<T>>> {
        let (send, receive) = mpsc::sync_channel(1);
        let work: Work = Box::new(move |storage| {
            let result = match storage {
                Ok(storage) => {
                    std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| operation(storage)))
                        .unwrap_or(Err(StorageError::Unavailable))
                }
                Err(error) => Err(*error),
            };
            let _ = send.send(result);
        });
        self.sender
            .upgrade()
            .ok_or(StorageError::Unavailable)?
            .try_send(work)
            .map_err(|error| match error {
                TrySendError::Full(_) => StorageError::Busy,
                TrySendError::Disconnected(_) => StorageError::Unavailable,
            })?;
        Ok(receive)
    }
}

impl LocalStorage {
    /// None means event loss. Only derived observations are disposable.
    pub fn invalidate_changes(
        &mut self,
        paths: Option<Vec<explorer_domain::platform::NativePath>>,
    ) -> StorageResult<()> {
        use explorer_domain::platform::NativePath;
        let connection = &mut *self.database.lock()?;
        let transaction = connection.transaction().map_err(super::sql_error)?;
        if paths.is_none() {
            self.caches.clear()?;
        }
        let tables = ["file_metadata", "thumbnail_metadata", "search_index_state"];
        if let Some(paths) = paths {
            for path in paths {
                let (platform, key) = match path {
                    NativePath::Unix(v) => (1, v),
                    NativePath::Windows(v) => {
                        (2, v.into_iter().flat_map(u16::to_le_bytes).collect())
                    }
                };
                self.caches.invalidate(&key)?;
                for table in tables {
                    transaction
                        .prepare_cached(&format!(
                            "DELETE FROM {table} WHERE path_platform=?1 AND path=?2"
                        ))
                        .map_err(super::sql_error)?
                        .execute(rusqlite::params![platform, &key])
                        .map_err(super::sql_error)?;
                }
            }
        } else {
            for table in tables {
                transaction
                    .execute(&format!("DELETE FROM {table}"), [])
                    .map_err(super::sql_error)?;
            }
        }
        transaction.commit().map_err(super::sql_error)
    }
}

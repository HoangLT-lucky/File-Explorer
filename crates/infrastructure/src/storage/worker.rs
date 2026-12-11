//! One bounded owner thread for database/cache I/O, including startup and shutdown.
use super::Database;
use crate::cache::{CacheConfig, CacheManager};
use explorer_domain::storage::{StorageError, StorageResult};
use std::{
    path::PathBuf,
    sync::{
        Arc, Weak,
        mpsc::{self, Receiver, SyncSender, TrySendError},
    },
    thread::{self, JoinHandle},
};
pub struct LocalStorage {
    pub database: Database,
    pub caches: CacheManager,
}
type Work = Box<dyn FnOnce(&mut StorageResult<LocalStorage>) + Send>;
pub struct StorageWorker {
    sender: Option<Arc<SyncSender<Work>>>,
    thread: Option<JoinHandle<()>>,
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
                    Ok(LocalStorage {
                        database: Database::open(&data.join("state.sqlite3"))?,
                        caches: CacheManager::open(&cache.join("thumbnails.sqlite3"), config)?,
                    })
                })();
                for work in receiver {
                    work(&mut storage);
                }
                if let Ok(storage) = storage.as_mut() {
                    let _ = storage.caches.cleanup();
                    let _ = storage.database.checkpoint();
                }
            })?;
        Ok(Self {
            sender: Some(Arc::new(sender)),
            thread: Some(thread),
        })
    }
    pub fn handle(&self) -> StorageResult<StorageHandle> {
        Ok(StorageHandle {
            sender: Arc::downgrade(self.sender.as_ref().ok_or(StorageError::Unavailable)?),
        })
    }
    pub fn submit<T: Send + 'static>(
        &self,
        operation: impl FnOnce(&mut LocalStorage) -> StorageResult<T> + Send + 'static,
    ) -> StorageResult<Receiver<StorageResult<T>>> {
        self.handle()?.submit(operation)
    }
}
impl Drop for StorageWorker {
    fn drop(&mut self) {
        self.sender.take();
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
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

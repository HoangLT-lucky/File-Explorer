//! Per-item Shell progress sink. A successful queue or missing path alone
//! cannot distinguish recycling from a permanent deletion.
use std::sync::atomic::{AtomicBool, Ordering};
use windows::Win32::{
    Foundation::E_ABORT,
    UI::Shell::{
        IFileOperationProgressSink, IFileOperationProgressSink_Impl, IShellItem,
        TSF_DELETE_RECYCLE_IF_POSSIBLE,
    },
};
use windows_core::{HRESULT, PCWSTR, Ref, Result, implement};

#[implement(IFileOperationProgressSink)]
pub(super) struct RecycleGuard {
    path: std::path::PathBuf,
    expected: explorer_application::filesystem::ObjectId,
    received: AtomicBool,
}

impl RecycleGuard {
    pub(super) fn new(
        path: std::path::PathBuf,
        expected: explorer_application::filesystem::ObjectId,
    ) -> Self {
        Self {
            path,
            expected,
            received: AtomicBool::new(false),
        }
    }
    pub(super) fn received(&self) -> bool {
        self.received.load(Ordering::Acquire)
    }
}

fn require_recycling(flags: u32) -> Result<()> {
    if flags & TSF_DELETE_RECYCLE_IF_POSSIBLE.0 as u32 == 0 {
        return Err(E_ABORT.into());
    }
    Ok(())
}

type Item<'a> = Ref<'a, IShellItem>;

#[allow(non_snake_case)]
impl IFileOperationProgressSink_Impl for RecycleGuard_Impl {
    fn PreDeleteItem(&self, flags: u32, _: Item) -> Result<()> {
        use explorer_application::operations::Native;
        require_recycling(flags)?;
        if std::fs::symlink_metadata(&self.path)
            .and_then(|m| super::WindowsPlatform::default().identity(&self.path, &m))
            .ok()
            != Some(self.expected)
        {
            return Err(E_ABORT.into());
        }
        Ok(())
    }
    fn PostDeleteItem(&self, _: u32, _: Item, status: HRESULT, recycled: Item) -> Result<()> {
        status.ok()?;
        // The Shell supplies a new IShellItem only for a recycled object.
        recycled.ok()?;
        self.received.store(true, Ordering::Release);
        Ok(())
    }

    // Only DeleteItem is queued. Reject any other proposed operation.
    fn PreRenameItem(&self, _: u32, _: Item, _: &PCWSTR) -> Result<()> {
        Err(E_ABORT.into())
    }
    fn PreMoveItem(&self, _: u32, _: Item, _: Item, _: &PCWSTR) -> Result<()> {
        Err(E_ABORT.into())
    }
    fn PreCopyItem(&self, _: u32, _: Item, _: Item, _: &PCWSTR) -> Result<()> {
        Err(E_ABORT.into())
    }
    fn PreNewItem(&self, _: u32, _: Item, _: &PCWSTR) -> Result<()> {
        Err(E_ABORT.into())
    }
    fn PostRenameItem(&self, _: u32, _: Item, _: &PCWSTR, hr: HRESULT, _: Item) -> Result<()> {
        hr.ok()
    }
    fn PostMoveItem(
        &self,
        _: u32,
        _: Item,
        _: Item,
        _: &PCWSTR,
        hr: HRESULT,
        _: Item,
    ) -> Result<()> {
        hr.ok()
    }
    fn PostCopyItem(
        &self,
        _: u32,
        _: Item,
        _: Item,
        _: &PCWSTR,
        hr: HRESULT,
        _: Item,
    ) -> Result<()> {
        hr.ok()
    }
    fn PostNewItem(
        &self,
        _: u32,
        _: Item,
        _: &PCWSTR,
        _: &PCWSTR,
        _: u32,
        hr: HRESULT,
        _: Item,
    ) -> Result<()> {
        hr.ok()
    }
    fn StartOperations(&self) -> Result<()> {
        Ok(())
    }
    fn FinishOperations(&self, hr: HRESULT) -> Result<()> {
        hr.ok()
    }
    fn UpdateProgress(&self, _: u32, _: u32) -> Result<()> {
        Ok(())
    }
    fn ResetTimer(&self) -> Result<()> {
        Ok(())
    }
    fn PauseTimer(&self) -> Result<()> {
        Ok(())
    }
    fn ResumeTimer(&self) -> Result<()> {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn refuses_non_recycling_and_requires_positive_receipt() {
        assert!(require_recycling(0).is_err());
        assert!(require_recycling(1).is_err());
        assert!(require_recycling(TSF_DELETE_RECYCLE_IF_POSSIBLE.0 as u32 | 1).is_ok());
        assert!(
            !RecycleGuard::new(
                std::path::PathBuf::new(),
                explorer_application::filesystem::ObjectId { volume: 1, file: 1 }
            )
            .received()
        );
    }
}

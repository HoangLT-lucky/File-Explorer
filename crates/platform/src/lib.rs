//! Native operating-system boundary. No native type escapes the application ports.
mod common;
#[cfg(target_os = "macos")]
mod macos;
pub mod mock;
pub mod paths;
pub mod startup;
#[cfg(target_os = "windows")]
mod windows;
pub use common::{from_path, to_path};
#[cfg(target_os = "macos")]
pub use macos::MacPlatform as NativePlatform;
#[cfg(target_os = "windows")]
pub use windows::WindowsPlatform as NativePlatform;

mod filesystem;
pub mod monitoring;

pub mod thumbnail;

pub mod archives;
pub mod preview;
pub mod search;
mod thumbnail_archive;

pub mod providers;

pub mod desktop;

pub mod cleanup_activity;
mod cleanup_safety;
pub mod system_inventory;

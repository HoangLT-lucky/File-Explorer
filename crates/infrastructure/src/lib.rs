//! Local persistence, disposable caches, configuration and diagnostics adapters.
pub mod config;
pub mod logging;

pub mod cache;
pub mod journal;
pub mod storage;

pub mod cleanup_rules;
pub mod search;
pub mod thumbnail_cache;
pub mod usage_index;

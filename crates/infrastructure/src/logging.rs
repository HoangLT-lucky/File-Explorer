//! JSON diagnostics to stderr; no file paths/content or user-supplied log filters.
use tracing::level_filters::LevelFilter;
use tracing_subscriber::{fmt, prelude::*};
fn targets(filter: LevelFilter) -> tracing_subscriber::filter::Targets {
    tracing_subscriber::filter::Targets::new()
        .with_target("explorer_desktop", filter)
        .with_target("explorer_infrastructure", filter)
}
pub fn init(level: &str) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let filter: LevelFilter = level.parse()?;
    tracing_subscriber::registry()
        .with(targets(filter))
        .with(
            fmt::layer()
                .json()
                .with_ansi(false)
                .with_writer(std::io::stderr),
        )
        .try_init()?;
    Ok(())
}
#[cfg(test)]
mod tests {
    use std::{
        io::{self, Write},
        sync::{Arc, Mutex},
    };
    #[derive(Clone)]
    struct Buffer(Arc<Mutex<Vec<u8>>>);
    impl Write for Buffer {
        fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
            self.0.lock().unwrap().extend_from_slice(bytes);
            Ok(bytes.len())
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }
    #[test]
    fn emits_parseable_structured_events() {
        let bytes = Arc::new(Mutex::new(Vec::new()));
        let copy = bytes.clone();
        use tracing_subscriber::prelude::*;
        let subscriber = tracing_subscriber::registry()
            .with(super::targets(super::LevelFilter::TRACE))
            .with(
                tracing_subscriber::fmt::layer()
                    .json()
                    .with_ansi(false)
                    .with_writer(move || Buffer(copy.clone())),
            );
        tracing::subscriber::with_default(subscriber, || {
            tracing::error!(target:"dependency", path="/private/secret", "untrusted log");
            tracing::info!(event = "foundation.test", workers = 4, "diagnostics ready")
        });
        let output = bytes.lock().unwrap();
        assert!(!String::from_utf8_lossy(&output).contains("secret"));
        let event: serde_json::Value = serde_json::from_slice(&output).unwrap();
        assert_eq!(event["fields"]["event"], "foundation.test");
        assert_eq!(event["fields"]["workers"], 4);
    }
}

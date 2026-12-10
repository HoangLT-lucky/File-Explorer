use explorer_domain::ResourceLimits;
use serde::Deserialize;
use std::fmt;

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AppConfig {
    pub profile: String,
    pub log_level: String,
    queue_capacity: usize,
    worker_count: usize,
}
#[derive(Debug)]
pub struct ConfigError;
impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(
            "Invalid application configuration; check profile, log level and resource limits.",
        )
    }
}
impl std::error::Error for ConfigError {}
impl AppConfig {
    pub fn load(development: bool, log_override: Option<&str>) -> Result<Self, ConfigError> {
        Self::parse(
            if development {
                include_str!("../../../config/development.toml")
            } else {
                include_str!("../../../config/production.toml")
            },
            log_override,
        )
    }
    pub fn parse(text: &str, log_override: Option<&str>) -> Result<Self, ConfigError> {
        let mut value: Self = toml::from_str(text).map_err(|_| ConfigError)?;
        if let Some(level) = log_override {
            value.log_level = level.into();
        }
        if !matches!(value.profile.as_str(), "development" | "production")
            || !matches!(
                value.log_level.as_str(),
                "error" | "warn" | "info" | "debug" | "trace"
            )
        {
            return Err(ConfigError);
        }
        value.limits()?;
        Ok(value)
    }
    pub fn limits(&self) -> Result<ResourceLimits, ConfigError> {
        ResourceLimits::new(self.queue_capacity, self.worker_count).map_err(|_| ConfigError)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_profiles_and_rejects_secret_bearing_filter_strings() {
        assert!(AppConfig::load(true, None).is_ok());
        assert!(AppConfig::load(false, None).is_ok());
        assert!(AppConfig::load(false, Some("debug,private_file=trace")).is_err());
        assert!(
            AppConfig::parse(
                "profile='production'\nlog_level='info'\nqueue_capacity=0\nworker_count=4",
                None
            )
            .is_err()
        );
        assert!(AppConfig::parse("unexpected=true", None).is_err());
    }
}

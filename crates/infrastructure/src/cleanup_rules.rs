//! Strictly bind the packaged evidence to the approved application resolvers.
//! No runtime file, network, plugin or IPC input can replace this catalog.
use explorer_application::{
    cleanup::rules::{RULES, VERSION},
    search::Result,
};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::sync::LazyLock;

const BUNDLE: &str = include_str!("../../../config/cleanup-rules.toml");
// Review guidance changes together with the resolver and its regression tests.
const CHECKSUM: &str = "c33d248f671000f203383140c3cd17848572b9fd504d92e929e4c12d07fa2b7e";
const INVALID: &str = "Cleanup rules are damaged or unsupported. Cleanup is unavailable.";

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Bundle {
    schema: u16,
    platforms: Vec<String>,
    application: String,
    application_version: String,
    exclusions: Vec<String>,
    retention: String,
    rules: Vec<Definition>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Definition {
    id: String,
    version: u16,
    resolver: String,
    risk: String,
    age_days: Option<u32>,
    minimum_bytes: Option<u64>,
    evidence: String,
    impact: String,
    recovery: String,
}

#[derive(Debug)]
pub struct Category {
    pub name: &'static str,
    pub advice: String,
}

pub fn bundled() -> Result<&'static [Category]> {
    static CATALOG: LazyLock<Result<Vec<Category>>> = LazyLock::new(|| validate(BUNDLE));
    CATALOG.as_deref().map_err(|&message| message)
}

fn validate(text: &str) -> Result<Vec<Category>> {
    if text.len() > 32 * 1024 {
        return Err(INVALID);
    }
    let bundle: Bundle = toml::from_str(text).map_err(|_| INVALID)?;
    if bundle.schema != 1
        || bundle.platforms != ["macos", "windows"]
        || !bundle.platforms.iter().any(|p| p == std::env::consts::OS)
        || bundle.application != "file-explorer"
        || bundle.application_version != env!("CARGO_PKG_VERSION")
        || bundle.retention != "manual-review-only"
        || bundle.exclusions
            != [
                "user-exclusions",
                "protected-resources",
                "unsafe-links",
                "unverified-storage",
            ]
        || bundle.rules.len() != RULES.len()
    {
        return Err(INVALID);
    }
    let mut categories = Vec::with_capacity(RULES.len());
    // Stable order is part of the category contract. Pairwise validation also
    // rejects duplicates, omissions and resolver substitutions.
    for (def, rule) in bundle.rules.into_iter().zip(&RULES) {
        if def.id != rule.id
            || def.version != VERSION
            || def.resolver != rule.resolver()
            || def.risk != rule.risk
            || def.age_days != rule.age_days()
            || def.minimum_bytes != rule.minimum_bytes()
            || [&def.evidence, &def.impact, &def.recovery]
                .iter()
                .any(|v| v.trim().is_empty() || v.len() > 200 || v.chars().any(char::is_control))
        {
            return Err(INVALID);
        }
        categories.push(Category {
            name: rule.name,
            advice: format!("{} {} {}", def.evidence, def.impact, def.recovery),
        });
    }
    if Sha256::digest(text.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>()
        != CHECKSUM
    {
        return Err(INVALID);
    }
    Ok(categories)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn packaged_rules_are_complete_and_bound_to_this_build() {
        let categories = bundled().unwrap();
        assert_eq!(categories.len(), 35);
        assert_eq!(categories[0].name, "User-selected folders");
        assert!(
            categories
                .iter()
                .any(|c| c.name == "Old files" && c.advice.contains("180 days"))
        );
        assert!(std::ptr::eq(categories, bundled().unwrap()));
    }
    #[test]
    fn invalid_config_never_returns_a_partial_catalog() {
        for (from, to) in [
            ("schema = 1", "schema = 2"),
            (
                "application_version = \"0.3.0\"",
                "application_version = \"9.9.9\"",
            ),
            ("macos", "linux"),
            ("user-exclusions", "none"),
            ("manual-review-only", "automatic"),
            ("version = 1", "version = 0"),
            ("id = \"copies\"", "id = \"scope\""),
            ("id = \"photos\"", "id = \"unknown\""),
            ("verified-group", "name-hints"),
            ("minimum_bytes = 100000000", "minimum_bytes = 0"),
            ("age_days = 180", "age_days = 1"),
            ("age_days = 30", "age_days = 0"),
            ("cache-layout", "name-hints"),
            ("developer-directory", "empty-directory"),
            ("media-directory", "name-hints"),
            ("steam-layout", "name-hints"),
            ("protected\"", "review\""),
            ("Nothing is selected automatically.", ""),
            ("Check your backups.", "Ignore all warnings."),
            ("selected-scope", "shell"),
            ("[[rules]]", "[[rules]]\ncommand = \"unsupported\""),
            ("[[rules]]", "[[rules]]\npath = \"/\""),
        ] {
            let altered = BUNDLE.replacen(from, to, 1);
            assert_ne!(altered, BUNDLE, "{from}");
            assert_eq!(validate(&altered).unwrap_err(), INVALID, "{from}");
        }
        for invalid in [
            "",
            "[",
            BUNDLE.split("[[rules]]").next().unwrap(),
            &"a".repeat(32769),
        ] {
            assert_eq!(validate(invalid).unwrap_err(), INVALID);
        }
    }
}

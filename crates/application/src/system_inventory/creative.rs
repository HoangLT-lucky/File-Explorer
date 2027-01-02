//! Local, deny-only hints. Matching a bundle label never verifies a publisher,
//! identifies an open document or grants access to a process.
use super::{ProcessOwner, ProcessSample};
use crate::process_safety::MonitorOnlyReason;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CreativeProfile {
    Lightroom,
    Photoshop,
    Luminar,
    CaptureOne,
    Premiere,
    Resolve,
}

impl CreativeProfile {
    /// Accept product names and numeric release suffixes, never substrings.
    pub fn from_name(name: &str) -> Option<Self> {
        if !name.is_ascii() || name.len() > 96 {
            return None;
        }
        let lower = name.trim().to_ascii_lowercase();
        let base = lower.strip_suffix(".exe").unwrap_or(&lower);
        let base = match base.rsplit_once(' ') {
            Some((product, version))
                if version.split('.').all(|n| {
                    !n.is_empty() && n.len() <= 4 && n.bytes().all(|b| b.is_ascii_digit())
                }) =>
            {
                product
            }
            _ => base,
        };
        match base {
            "adobe lightroom" | "adobe lightroom classic" | "lightroom" | "lightroom classic" => {
                Some(Self::Lightroom)
            }
            "adobe photoshop" | "photoshop" => Some(Self::Photoshop),
            "luminar" | "luminar neo" | "luminar ai" | "luminarai" => Some(Self::Luminar),
            "capture one" | "capture one pro" => Some(Self::CaptureOne),
            "adobe premiere pro" | "premiere pro" | "adobe premiere" => Some(Self::Premiere),
            "davinci resolve" | "davinci resolve studio" | "resolve" => Some(Self::Resolve),
            _ => None,
        }
    }
}

impl ProcessSample {
    /// Use the closest discovered application for helpers too. Never use the
    /// process display name to infer an application from an unlinked sample.
    pub fn creative_profile(&self) -> Option<CreativeProfile> {
        if self.pid <= 1
            || self.owner != Some(ProcessOwner::CurrentUser)
            || self.instance_id.as_ref().is_none_or(String::is_empty)
            || self.app_key.as_ref().is_none_or(String::is_empty)
            || !matches!(
                self.monitor_only_reason,
                MonitorOnlyReason::ProtectionUnknown | MonitorOnlyReason::ControlsDisabled
            )
        {
            return None;
        }
        CreativeProfile::from_name(self.app_name.as_deref()?)
    }
}

#[cfg(test)]
mod tests {
    use super::CreativeProfile::*;
    use super::*;

    #[test]
    fn specific_products_accept_releases_but_reject_lookalikes() {
        for (name, profile) in [
            ("Adobe Lightroom Classic", Lightroom),
            ("Photoshop.exe", Photoshop),
            ("Adobe Photoshop 2026", Photoshop),
            ("Luminar Neo", Luminar),
            ("Luminar AI", Luminar),
            ("Capture One Pro 16.4", CaptureOne),
            ("Adobe Premiere Pro 2025", Premiere),
            ("DaVinci Resolve Studio 19", Resolve),
            ("RESOLVE.EXE", Resolve),
        ] {
            assert_eq!(CreativeProfile::from_name(name), Some(profile), "{name}");
        }
        for name in [
            "My Photoshop",
            "Photoshop Helper",
            "Lightroom Backups",
            "Luminar.exe.old",
            "Capture One 1..0",
            "Resolve Tool",
            "Resolve 2026a",
            "Premiere notes",
            "Resolve\0",
        ] {
            assert_eq!(CreativeProfile::from_name(name), None, "{name}");
        }
    }
}

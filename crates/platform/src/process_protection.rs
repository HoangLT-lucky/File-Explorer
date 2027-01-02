//! Deny-only evidence from libproc. Never trust display names, parents or bundle labels.
use super::{Counters, sampled_identity};
use explorer_application::process_safety::{ImageRole, KernelState, Target};
use std::path::{Component, Path};

// Darwin sys/proc_info.h, proc_bsdinfo.pbi_flags.
const PROC_FLAG_SYSTEM: u32 = 1;
const PROC_FLAG_TRACED: u32 = 2;
const PROC_FLAG_INEXIT: u32 = 4;
const PROC_FLAG_PSUGID: u32 = 0x2000;

pub(super) fn kernel(first: &libc::proc_bsdinfo, last: &libc::proc_bsdinfo) -> KernelState {
    let groups = |info: &libc::proc_bsdinfo| [info.pbi_gid, info.pbi_rgid, info.pbi_svgid];
    state(
        first.pbi_flags | last.pbi_flags,
        groups(first),
        groups(last),
    )
}

fn state(flags: u32, first: [u32; 3], last: [u32; 3]) -> KernelState {
    if flags & PROC_FLAG_SYSTEM != 0 {
        KernelState::System
    } else if flags & PROC_FLAG_PSUGID != 0 || first.contains(&0) || last.contains(&0) {
        KernelState::Privileged
    } else if flags & (PROC_FLAG_TRACED | PROC_FLAG_INEXIT) != 0
        || first != last
        || first != [first[0]; 3]
        || first.contains(&u32::MAX)
    {
        KernelState::Unstable
    } else {
        KernelState::Ordinary
    }
}

fn role(path: Option<&Path>, system_bundle: bool) -> ImageRole {
    let Some(path) = path.filter(|p| {
        p.is_absolute()
            && p.file_name().is_some()
            && !p.components().any(|c| c == Component::ParentDir)
    }) else {
        return ImageRole::Unavailable;
    };
    if [
        "/System",
        "/bin",
        "/sbin",
        "/usr/bin",
        "/usr/sbin",
        "/usr/libexec",
        "/Library/Apple/System",
    ]
    .iter()
    .any(|root| path.starts_with(root))
    {
        return match path.file_name().and_then(|n| n.to_str()) {
            Some(
                "launchd" | "loginwindow" | "WindowServer" | "Finder" | "Dock" | "SystemUIServer",
            ) => ImageRole::Critical,
            Some(
                "securityd" | "trustd" | "syspolicyd" | "amfid" | "authd" | "taskgated"
                | "endpointsecurityd" | "XProtect" | "XProtectService" | "XProtectRemediator"
                | "tccd" | "sandboxd",
            ) => ImageRole::SecurityService,
            _ => ImageRole::System,
        };
    }
    if system_bundle
        || path.starts_with("/Library/SystemExtensions")
        || path.starts_with("/Library/DriverExtensions")
    {
        ImageRole::System
    } else {
        ImageRole::Unclassified
    }
}

pub(super) fn classify(pid: u32, row: &Counters, system_bundle: bool) -> Target {
    Target::classify(
        sampled_identity(pid, row),
        std::process::id(),
        row.kernel,
        role(row.path.as_deref(), system_bundle),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kernel_flags_and_group_changes_are_independent_denials() {
        let normal = [20; 3];
        assert_eq!(state(0, normal, normal), KernelState::Ordinary);
        for (flag, expected) in [
            (PROC_FLAG_SYSTEM, KernelState::System),
            (PROC_FLAG_TRACED, KernelState::Unstable),
            (PROC_FLAG_INEXIT, KernelState::Unstable),
            (PROC_FLAG_PSUGID, KernelState::Privileged),
        ] {
            assert_eq!(state(flag, normal, normal), expected);
        }
        for groups in [
            [20, 20, 0],
            [0, 20, 20],
            [21; 3],
            [20, 21, 20],
            [u32::MAX; 3],
        ] {
            assert_ne!(state(0, groups, normal), KernelState::Ordinary);
            assert_ne!(state(0, normal, groups), KernelState::Ordinary);
        }
    }

    #[test]
    fn service_roles_require_system_roots_and_complete_components() {
        use ImageRole::*;
        for (path, expected) in [
            ("/sbin/launchd", Critical),
            (
                "/System/Library/CoreServices/Finder.app/Contents/MacOS/Finder",
                Critical,
            ),
            ("/usr/libexec/trustd", SecurityService),
            ("/usr/sbin/securityd", SecurityService),
            ("/Library/SystemExtensions/a/service", System),
            ("/usr/bin/other", System),
            ("/Systematic/trustd", Unclassified),
            ("/usr/libexec-local/securityd", Unclassified),
            (
                "/Applications/Finder.app/Contents/MacOS/Finder",
                Unclassified,
            ),
            ("relative/loginwindow", Unavailable),
            ("/Applications/../System/tool", Unavailable),
        ] {
            assert!(role(Some(Path::new(path)), false) == expected, "{path}");
        }
        assert!(role(None, false) == Unavailable);
        assert!(role(Some(Path::new("/Applications/Test")), true) == System);
    }
}

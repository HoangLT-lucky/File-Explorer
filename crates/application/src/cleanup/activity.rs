//! Aggregate activity only. Process names are hints for deferral, never permission
//! to remove a file or a substitute for the native file-in-use probe.
use crate::search::Result;

#[derive(Debug, Default, Clone, Copy)]
pub struct Activity {
    pub processes: Option<usize>,
    pub build: bool,
    pub render: bool,
    pub editor: bool,
    pub disk_bytes_per_second: Option<u64>,
}

impl Activity {
    pub fn observe(&mut self, name: &str) {
        // For cleanup a name alone may defer work, never authorize it.
        if crate::system_inventory::CreativeProfile::from_name(name).is_some() {
            self.editor = true;
            return;
        }
        let lower = name.trim().to_ascii_lowercase();
        let exe = lower.strip_suffix(".exe").unwrap_or(&lower);
        match exe {
            "cargo" | "rustc" | "make" | "gmake" | "ninja" | "cmake" | "msbuild" | "cl"
            | "clang" | "clang++" | "gcc" | "g++" | "xcodebuild" | "swift-build"
            | "swift-frontend" | "javac" | "gradle" | "webpack" | "esbuild" => self.build = true,
            "ffmpeg" | "blender" | "aerender" | "handbrakecli" | "compressor" | "render"
            | "mediaencoder" => self.render = true,
            "final cut pro" | "afterfx" | "logic pro" => self.editor = true,
            _ if exe.starts_with("adobe media enc") => self.render = true,
            _ if [
                "adobe photoshop",
                "adobe premiere",
                "adobe after eff",
                "adobe lightroom",
            ]
            .iter()
            .any(|p| exe.starts_with(p)) =>
            {
                self.editor = true
            }
            _ => {}
        }
    }
    pub fn check(&self) -> Result<()> {
        if self.build {
            return Err("Build tools detected. Wait for the build to finish and scan again.");
        }
        if self.render {
            return Err(
                "Rendering or encoding tools detected. Wait for them to finish and scan again.",
            );
        }
        if self.editor {
            return Err(
                "An editing app is running. Save your work and close it before scanning again.",
            );
        }
        match (self.processes, self.disk_bytes_per_second) {
            (Some(1..), Some(rate)) if rate < 64 * 1024 * 1024 => Ok(()),
            (Some(1..), Some(_)) => {
                Err("Heavy disk activity. Wait for disk traffic to settle and scan again.")
            }
            _ => Err("Process or disk activity is unknown. Check access and scan again."),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn unknown_or_heavy_activity_never_authorizes_cleanup() {
        let mut sample = Activity::default();
        assert!(sample.check().is_err());
        sample.processes = Some(1);
        assert!(sample.check().is_err());
        sample.disk_bytes_per_second = Some(64 << 20);
        assert!(sample.check().is_err());
        sample.disk_bytes_per_second = Some(0);
        assert!(sample.check().is_ok());
        sample.processes = Some(0);
        assert!(sample.check().is_err());
    }
    #[test]
    fn matches_tool_names_without_substring_false_positives() {
        let mut sample = Activity {
            processes: Some(1),
            disk_bytes_per_second: Some(10),
            ..Default::default()
        };
        for name in [
            "Finder",
            "explorer.exe",
            "makeup",
            "RendererHelper",
            "cargo-notes",
        ] {
            sample.observe(name);
        }
        assert!(sample.check().is_ok());
        for name in [
            "MSBuild.EXE",
            "xcodebuild",
            "rustc",
            "FFmpeg",
            "Blender.exe",
            "Adobe Media Encoder",
            "Adobe Photoshop 2026",
            "Resolve.exe",
            "Luminar Neo",
            "Capture One 23",
            "Adobe Lightroom Classic",
            "Adobe Premiere Pro 2026",
            "DaVinci Resolve Studio",
        ] {
            let mut busy = sample;
            busy.observe(name);
            assert!(busy.check().is_err(), "{name}");
        }
    }
}

use std::{env, path::PathBuf, process::Command};

fn main() {
    println!("cargo:rerun-if-changed=native/thumbnail.m");
    println!("cargo:rerun-if-changed=native/viewer.h");
    println!("cargo:rerun-if-changed=native/thumbnail-sandbox.plist");
    println!("cargo:rerun-if-changed=native/thumbnail-info.plist");
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("macos") {
        return;
    }
    let arch = match env::var("CARGO_CFG_TARGET_ARCH").as_deref() {
        Ok("aarch64") => "arm64",
        Ok("x86_64") => "x86_64",
        _ => panic!("unsupported Mac architecture"),
    };
    let out = PathBuf::from(env::var_os("OUT_DIR").expect("OUT_DIR"));
    println!("cargo:rerun-if-changed=native/desktop.m");
    println!("cargo:rerun-if-changed=native/process_files.m");
    println!("cargo:rerun-if-changed=native/graceful_quit.m");
    println!("cargo:rerun-if-changed=native/restart.h");
    for source in ["thumbnail", "desktop", "process_files", "graceful_quit"] {
        let object = out.join(format!("{source}.o"));
        assert!(
            Command::new("/usr/bin/clang")
                .args([
                    "-arch",
                    arch,
                    "-mmacosx-version-min=14.0",
                    "-fobjc-arc",
                    "-Wall",
                    "-Wextra",
                    "-Werror",
                    "-c",
                    &format!("native/{source}.m"),
                    "-o"
                ])
                .arg(&object)
                .status()
                .expect("run clang")
                .success()
        );
        assert!(
            Command::new("/usr/bin/ar")
                .arg("crs")
                .arg(out.join("libexplorer_thumbnail.a"))
                .arg(object)
                .status()
                .expect("run ar")
                .success()
        );
    }
    let helper = out.join("explorer-media-helper");
    let compile = Command::new("/usr/bin/clang")
        .args([
            "-arch",
            arch,
            "-mmacosx-version-min=14.0",
            "-fobjc-arc",
            "-Wall",
            "-Wextra",
            "-Werror",
            "-DEXPLORER_SANDBOX_HELPER",
            "-Wl,-sectcreate,__TEXT,__info_plist,native/thumbnail-info.plist",
            "native/thumbnail.m",
            "-o",
        ])
        .arg(&helper)
        .args([
            "-framework",
            "AppKit",
            "-framework",
            "ImageIO",
            "-framework",
            "CoreGraphics",
            "-framework",
            "UniformTypeIdentifiers",
            "-larchive",
            "-framework",
            "CoreImage",
            "-framework",
            "AVFoundation",
            "-framework",
            "CoreMedia",
        ])
        .status()
        .expect("compile sandboxed media helper");
    assert!(compile.success());
    println!("cargo:rerun-if-env-changed=EXPLORER_HELPER_IDENTITY");
    let identity = env::var("EXPLORER_HELPER_IDENTITY").unwrap_or_else(|_| "-".into());
    let mut signer = Command::new("/usr/bin/codesign");
    if identity != "-" {
        signer.args(["--options", "runtime", "--timestamp"]);
    }
    let sign = signer
        .args([
            "--force",
            "--sign",
            &identity,
            "--identifier",
            "dev.fileexplorer.thumbnail-helper",
            "--entitlements",
            "native/thumbnail-sandbox.plist",
        ])
        .arg(&helper)
        .status()
        .expect("sign sandboxed media helper");
    assert!(sign.success());
    println!("cargo:rustc-link-search=native={}", out.display());
    println!("cargo:rustc-link-lib=static=explorer_thumbnail");
    for framework in [
        "Security",
        "Quartz",
        "AppKit",
        "ImageIO",
        "UniformTypeIdentifiers",
        "CoreGraphics",
    ] {
        println!("cargo:rustc-link-lib=framework={framework}");
    }
}

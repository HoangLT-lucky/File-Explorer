//! Native only. The webview has no update permissions, URL input or installation command.
use base64::{Engine, engine::general_purpose::STANDARD};
use minisign_verify::{PublicKey, Signature};
use reqwest::{Client, Url};
use std::{
    sync::{
        Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::Duration,
};
use tauri::{Emitter, Manager, WebviewWindow};
use tauri_plugin_updater::{Update, UpdaterExt};
type Result<T> = std::result::Result<T, ()>;

#[derive(Default)]
pub struct Pending {
    busy: AtomicBool,
    install: Mutex<Option<(Update, Vec<u8>)>>,
}
fn trusted(url: &Url, feed: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str().is_some()
        && url.origin() == feed.origin()
        && url.username().is_empty()
        && url.password().is_none()
        && url.fragment().is_none()
        && url.query().is_none()
}
async fn fetch(client: &Client, url: Url, limit: usize) -> Result<Vec<u8>> {
    let mut response = client.get(url).send().await.map_err(|_| ())?;
    if response.status() != reqwest::StatusCode::OK
        || response
            .content_length()
            .is_some_and(|size| size > limit as u64)
    {
        return Err(());
    }
    let mut data = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| ())? {
        if chunk.len() > limit - data.len() {
            return Err(());
        }
        data.extend_from_slice(&chunk);
    }
    if data.is_empty() {
        return Err(());
    }
    Ok(data)
}
fn decode(text: &str) -> Result<String> {
    String::from_utf8(STANDARD.decode(text.trim()).map_err(|_| ())?).map_err(|_| ())
}
fn manifest(data: &[u8], sig: &[u8], key: &str, target: &str) -> Result<serde_json::Value> {
    let public = PublicKey::decode(&decode(key)?).map_err(|_| ())?;
    let signature =
        Signature::decode(&decode(std::str::from_utf8(sig).map_err(|_| ())?)?).map_err(|_| ())?;
    public.verify(data, &signature, true).map_err(|_| ())?;
    let raw: serde_json::Value = serde_json::from_slice(data).map_err(|_| ())?;
    if !raw["platforms"][target].is_object()
        || raw.get("url").is_some()
        || raw.get("signature").is_some()
    {
        return Err(());
    }
    Ok(raw)
}
fn status(window: &WebviewWindow, id: &str) {
    let _ = window.emit_to(window.label(), "shell-command", id);
}
async fn check(window: &WebviewWindow, automatic: bool) -> Result<()> {
    let app = window.app_handle();
    let config = app.config().plugins.0.get("updater").ok_or(())?;
    let feed = Url::parse(config["endpoints"][0].as_str().ok_or(())?).map_err(|_| ())?;
    if !trusted(&feed, &feed) {
        return Err(());
    }
    let client = Client::builder()
        .https_only(true)
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(90))
        .build()
        .map_err(|_| ())?;
    let target = format!(
        "{}-{}",
        if cfg!(windows) { "windows" } else { "darwin" },
        std::env::consts::ARCH
    );
    let signature = Url::parse(&format!("{feed}.sig")).map_err(|_| ())?;
    let data = fetch(&client, feed.clone(), 128 * 1024).await?;
    let sig = fetch(&client, signature, 4096).await?;
    let raw = manifest(&data, &sig, config["pubkey"].as_str().ok_or(())?, &target)?;
    let updater = app
        .updater_builder()
        .target(target)
        .version_comparator(|current, release| {
            release.version > current && release.version.pre.is_empty()
        })
        .build()
        .map_err(|_| ())?;
    let Some(update) = updater.restore_update(raw).map_err(|_| ())? else {
        if !automatic {
            status(window, "update-current");
        }
        return Ok(());
    };
    if !trusted(&update.download_url, &feed) {
        return Err(());
    }
    let message = format!(
        "Download File Explorer {} and install it after the next clean quit? Finish any file operations before quitting. Reopen the app to use the new version.",
        update.version
    );
    let prompt = window.clone();
    let consent = tauri::async_runtime::spawn_blocking(move || {
        crate::native::on_ui(&prompt, move || {
            explorer_platform::desktop::confirm_destructive(&message)
        })
    })
    .await
    .map_err(|_| ())?
    .map_err(|_| ())?;
    if !consent {
        status(window, "update-cancelled");
        return Ok(());
    }
    status(window, "update-downloading");
    let bytes = fetch(&client, update.download_url.clone(), 128 * 1024 * 1024).await?;
    update.verify(&bytes).map_err(|_| ())?;
    *app.state::<Pending>().install.lock().map_err(|_| ())? = Some((update, bytes));
    status(window, "update-ready");
    Ok(())
}
pub fn start(window: WebviewWindow, automatic: bool) {
    if window.state::<crate::RuntimeState>().smoke {
        return;
    }
    let pending = window.state::<Pending>();
    if pending.install.lock().is_ok_and(|p| p.is_some()) {
        status(&window, "update-ready");
        return;
    }
    if pending.busy.swap(true, Ordering::AcqRel) {
        return;
    }
    if !automatic {
        status(&window, "update-checking");
    }
    tauri::async_runtime::spawn(async move {
        if check(&window, automatic).await.is_err() && !automatic {
            status(&window, "update-error");
        }
        window
            .state::<Pending>()
            .busy
            .store(false, Ordering::Release);
    });
}
pub fn finish(app: &tauri::AppHandle) -> std::io::Result<()> {
    let pending = app.state::<Pending>();
    let package = pending
        .install
        .lock()
        .map_err(|_| std::io::Error::other("Update state unavailable"))?
        .take();
    if let Some((update, bytes)) = package {
        update
            .install(bytes)
            .map_err(|_| std::io::Error::other("Signed installation failed"))?;
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reject_other_origins_credentials_and_plaintext() {
        let feed = Url::parse("https://updates.invalid/feed.json").unwrap();
        assert!(trusted(&feed.join("v1/app.zip").unwrap(), &feed));
        for url in [
            "http://updates.invalid/app",
            "https://updates.invalid:8443/app",
            "https://updates.invalid.example/app",
            "https://name@updates.invalid/app",
            "https://updates.invalid/app?key=test",
            "https://updates.invalid/app#x",
        ] {
            assert!(!trusted(&Url::parse(url).unwrap(), &feed));
        }
    }
    #[test]
    fn no_unsigned_manifest() {
        assert!(manifest(b"{}", b"bad", "invalid", "darwin-aarch64").is_err());
    }

    // Offline fixture produced by Tauri signer. Its disposable private key was discarded.
    #[test]
    fn valid_manifest_rejects_wrong_platform_and_changed_bytes() {
        let data=br#"{"version":"1.0.0","platforms":{"darwin-aarch64":{"url":"https://updates.invalid/test.zip","signature":"fixture"}}}"#;
        let key = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDVGN0U2OTYyNjUwN0JFNjAKUldSZ3ZnZGxZbWwrWDNWdDI3VkFXc2kwakF1d2FxWlRkRlhtekRGblYvUStMRHlsaHhnVmNUTDgK";
        let sig=b"dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVSZ3ZnZGxZbWwrWDgwMENHZ1o2TWszaWtUSmdmbGl4MGFWR1hQeGRpY2tGTnJEZkh2NXBCdExNVk5UTmF0bUk2MnI5dEt3bnhFUFl3RG9UMkVoZFlrbTZiN3lQaE1pUUF3PQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk3NjQxODM3CWZpbGU6dGVzdC5qc29uCXZlcnNpb246MS4wLjAKTkZCcmlveEJ0NGlwZnZ5UjNaOWt4VUJ3NTJ1R1h0UlhNQnpBSkM1RDQwYXhxOHltbGlscGxlQ20vTmdyU2RsK2Q5QXlZY1lEUlFaRlpkSGkrL1VmQnc9PQo=";
        assert!(manifest(data, sig, key, "darwin-aarch64").is_ok());
        assert!(manifest(data, sig, key, "windows-x86_64").is_err());
        let mut edited = data.to_vec();
        edited[12] = b'9';
        assert!(manifest(&edited, sig, key, "darwin-aarch64").is_err());
    }
}

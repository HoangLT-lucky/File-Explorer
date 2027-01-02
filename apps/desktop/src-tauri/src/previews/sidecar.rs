//! Explicit, create-only sidecar export. No paths or XML supplied by the webview.
use super::*;
use std::{io::Write, path::Path};

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Export {
    version: u8,
    request_id: String,
    snapshot: String,
    index: usize,
    rating: u8,
    color: String,
    flag: String,
}
fn packet(rating: u8, color: &str, flag: &str) -> Option<String> {
    if rating > 5
        || !matches!(color, "" | "Red" | "Yellow" | "Green" | "Blue" | "Purple")
        || !matches!(flag, "" | "Pick" | "Reject")
    {
        return None;
    }
    Some(format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:fe="urn:dev.fileexplorer:photography:1.0/"
   xmp:Rating="{rating}" xmp:Label="{color}" fe:Flag="{flag}"/>
 </rdf:RDF>
</x:xmpmeta>"#
    ))
}
fn save(
    parent: &Path,
    leaf: &Path,
    root: explorer_application::filesystem::ObjectId,
    xml: &str,
) -> std::io::Result<()> {
    let mut output = explorer_platform::thumbnail::create_sidecar(parent, leaf, root)?;
    output.write_all(xml.as_bytes())?;
    output.sync_all()
}

#[tauri::command]
pub async fn export_photo_xmp(window: WebviewWindow, request: Export) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    let invalid = || api_error(AppError::InvalidRequest);
    let xml = packet(request.rating, &request.color, &request.flag).ok_or_else(invalid)?;
    if request.index > 200000 {
        return Err(invalid());
    }
    let target = Target {
        owner: window.label().into(),
        snapshot: request.snapshot.parse().map_err(|_| invalid())?,
        index: request.index,
    };
    let app = window.app_handle().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let browse = app.state::<Arc<BrowseState>>();
        let _worker = browse
            .2
            .enter()
            .ok_or_else(|| api_error(AppError::Cancelled))?;
        let (_file, ext) = target.open(&app, None).map_err(|_| invalid())?;
        if preview::detect(&ext)
            .map_err(|_| invalid())?
            .capabilities()
            .kind
            != "image"
        {
            return Err(invalid());
        }
        let source = resolve(
            &app.state::<Arc<BrowseState>>(),
            &app.state::<Arc<FilesystemEngine>>(),
            &target.owner,
            target.snapshot,
            target.index,
        )
        .ok_or_else(invalid)?;
        let leaf = explorer_platform::to_path(&source.entry.name).map_err(|_| invalid())?;
        app.state::<Arc<crate::operations::Operations>>()
            .archive_access(&source.root, || {
                save(&source.root, &leaf, source.root_id, &xml).map_err(|_| "Cannot save sidecar")
            })
            .map_err(|_| api_error(AppError::Forbidden))
    })
    .await
    .map_err(|_| api_error(AppError::Internal))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use explorer_application::filesystem::FilesystemProvider;
    #[test]
    fn export_is_a_sibling_only_and_never_replaces_a_file() {
        let dir = tempfile::tempdir().unwrap();
        let parent = dir.path();
        let id = explorer_platform::NativePlatform::default()
            .inspect(&explorer_platform::from_path(parent))
            .unwrap()
            .object_id
            .unwrap();
        let leaf = Path::new("München.arw");
        std::fs::write(parent.join(leaf), b"original").unwrap();
        assert!(packet(6, "", "").is_none());
        assert!(packet(3, "<tag>", "").is_none());
        assert!(packet(3, "Blue", "bad").is_none());
        let xml = packet(5, "Blue", "Pick").unwrap();
        assert!(xml.contains("xmp:Rating=\"5\""));
        assert!(save(parent, Path::new("../escape.arw"), id, &xml).is_err());
        save(parent, leaf, id, &xml).unwrap();
        assert!(save(parent, leaf, id, "replacement").is_err());
        assert_eq!(
            std::fs::read_to_string(parent.join("München.xmp")).unwrap(),
            xml
        );
        assert_eq!(std::fs::read(parent.join(leaf)).unwrap(), b"original");
    }
}

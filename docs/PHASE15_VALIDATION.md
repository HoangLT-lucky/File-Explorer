# Phase 15 · Photography workspace

Open a folder and select **Photography**. The tab uses the current directory, filename search and sort order. Use the address bar, sidebar, Parent or Folders to move between shoots. The contact sheet is a virtualized on-screen grid with adjustable thumbnail size.

## Cull a shoot

| Action  | Controls                                                                                                                                                                                           |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browse  | Focus the contact sheet and use the arrow keys, Home or End. Shift extends a range. Command-click or Ctrl-click toggles individual photos. Command+A or Ctrl+A selects the current results.        |
| Review  | Double-click, Enter or Space opens the viewer. F requests full screen. Escape leaves full screen, then closes the viewer. The in-window layout remains available when the OS declines full screen. |
| Compare | Select two photos and press C, or compare the current photo with a neighbor. Select a pane before marking it. The Phase 14 pan, zoom, rotation and synchronization controls remain available.      |
| Rate    | Use 1–5 for stars and 0 to clear. In Photography these keys take precedence over fit and actual size. Use the viewer buttons for those zoom levels.                                                |
| Flag    | P picks, X rejects, U clears. Rejection never removes a file.                                                                                                                                      |
| Label   | 6–9 set red, yellow, green and blue. V sets purple and B clears the label.                                                                                                                         |
| Batch   | On the sheet, marks apply to the selected results. The Info panel shows the active image's marks. During review only the active pane changes.                                                      |

**RAW + JPEG** groups a single RAW with a single JPEG sharing a case-insensitive stem. Ambiguous groups remain separate. Paired tiles use the companion thumbnail and open the RAW in review. The RAW supplies the displayed marks. A paired edit updates the changed fields on both files. Turn pairing off to inspect or mark files individually.

**Filters** intersects camera, lens, capture day, format, rating or minimum rating, color, flag, ISO, aperture, shutter speed, focal length and orientation. Capture values appear as indexing progresses. Date uses the recorded camera date. Orientation accounts for EXIF rotation. GPS is shown locally when available. Failed reads can be retried. Missing metadata never prevents assigning local marks.

**Collections** saves the selection or the active filter rules under a name. Add or remove photos from manual collections. Smart collections re-evaluate as marks and indexed fields change. A review keeps its starting sequence until it closes, so changing a rating never skips the next photo. The catalog supports 100 collections per folder. Deleting a collection requires confirmation and preserves photos and marks.

## Data and interoperability

The catalog is local to the webview profile. Folder and leaf identity use native path units, size and modification time in seconds. Moving, renaming or replacing a photo may detach its marks. A replacement with the same path, size and timestamp can inherit them. Clearing profile data can erase the catalog. A storage error is surfaced in the workspace. Thumbnail size and pairing preferences are local. Capture data and GPS are cached in memory only, except for values explicitly saved in smart rules.

Select one photo and use **Import XMP** to choose a UTF-8 packet up to 256 KiB. The reader accepts RDF attributes and elements for XMP Rating and Label, including a rating of −1 as rejection. It rejects DTDs, entities and malformed documents. **Export XMP** creates a same-stem sibling beside the photo. It writes 0–5 stars and the English label in Adobe's XMP namespace and the independent flag in a File Explorer namespace. No other fields or GPS are exported. Existing files are never overwritten. If creation or synchronization fails, check for a partial sidecar before retrying. There is no automatic sidecar merge, external edit synchronization or RAW write-back.

## Formats and performance limits

- The recognized RAW set includes Sony ARW, Fujifilm RAF, Canon CR2 and CR3, Nikon NEF, Leica and generic DNG, plus SR2, SRF, CRW, NRW, ORF, RW2, PEF, RWL, SRW, 3FR, IIQ, MOS and RAW. A recognized extension does not guarantee a usable preview or system codec.
- macOS uses bounded TIFF-family IFD and JPEG strip references, the RAF preview pointer or a JPEG marker search within the first 64 MiB of a Canon CRX-branded container. ImageIO validates preview dimensions and reads camera properties. Windows requests a WIC preview or thumbnail and uses the frame metadata reader. Unsupported layouts and missing codecs can produce a placeholder or incomplete fields.
- **Decode full RAW** explicitly requests sensor rendering in the active pane through Core Image on macOS or the installed WIC codec on Windows. A reduced overview and visible detail tiles share native source coordinates. Use **Use embedded preview** to switch back. The output is for selection and inspection. No image editing engine, print proofing or sensor export is included.
- Metadata is read in the background, prioritizing selected and mounted photos. The scan pauses during review and can be paused manually. Results publish in batches about every 100 ms. The process-local cache retains up to 8,192 successful captures. Groups contain up to 4,096 directory entries, fetched in pages of up to 256. Filters, collection views, Select All and pairing apply within a group. Active filters and the chosen collection carry over to the next group. The group boundary or filename search may separate companions.
- RAW input is capped at 512 MiB. The image worker retains the four-second deadline, 200 MP dimension bound and 12 MiB output limit. The default worker budget is 120 MiB. Explicit sensor rendering reserves the whole 256 MiB scheduler pool to exclude concurrent jobs and has a separate 640 MiB worker ceiling. macOS polls physical footprint, which can miss short spikes. Windows uses a Job Object. A failed decode can be retried or switched back to the embedded preview.

## Validation on Apple Silicon

- Rust formatting, workspace Clippy with warnings denied, and 121 Rust tests passed. Integration fixtures exercise TIFF JPEG offsets, a DNG-style JPEG strip, RAF, CRX-branded JPEG extraction, missing payloads, metadata fallback, GPS and exposure fields, source preservation and exclusive sidecar creation. The Windows x64 platform library passed cross-target Clippy.
- `pnpm check` passed, including 46 Vitest tests, type checking, lint, formatting, generated contract validation and dependency boundaries. The production frontend and native debug build passed. Vite warned that the main minified JS chunk exceeded 500 kB.
- `pnpm test:e2e --workers=4` passed 90 tests across Chromium and WebKit. The photography fixture uses simulated IPC, 2,048 files, fewer than 100 mounted options, a paired capture, multi-selection, immediate rating changes, dynamic smart membership, comparison, full-screen layout, switching decode modes, catalog persistence and XMP controls. The native smoke test separately exercised metadata-only IPC and sidecar creation on a disposable BMP.
- `pnpm viewer:bench` ran five iterations on generated files. Median isolated 24 MP JPEG overview and detail tile times were 173.3 ms and 36.5 ms. The same JPEG in a synthetic RAF measured 175.1 ms and 37.9 ms. These figures exclude directory reads, IPC and display.
- A read-only check on one Sony ARW produced a 1,616 × 1,080 embedded preview and a 6,000 × 4,000 sensor view. The container supplied model, lens, time, ISO, aperture, focal length and exposure. A full-resolution detail tile rendered successfully. A single direct helper run measured about 465 MB peak physical footprint for the sensor overview and 118 MB for one full-resolution tile. SHA-256 matched before and after. No source photo or personal metadata is included in the repository.

## Remaining qualification

Real Fujifilm, Canon, Nikon, Leica and generic DNG bodies, Windows runtime codecs, Intel Mac, screen readers, physical full-screen transitions and long sessions with large catalogs remain unverified. The [native and browser CI matrix](../.github/workflows/validate.yml) includes Windows x64 and macOS. Next, test a representative licensed camera corpus, unusual orientations and sidecars from multiple photo managers. Measure cold folder scans and catalog save latency before expanding the group size. See [ADR 0017](adr/0017-photography.md).

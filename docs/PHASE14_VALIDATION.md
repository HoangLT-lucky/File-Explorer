# Phase 14 · Professional image viewer

Select a picture in a native directory and press **Space** or **Enter**, double-click it, or use **Open image viewer** in the inspector. The filmstrip follows directory order and skips non-images. The inspector still provides quick file previews.

| Action         | Controls                                                                                                                                                                                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browse         | Left and Right arrows or filmstrip thumbnails. S starts or pauses a four-second slideshow that stops at the end.                                                                                                                                                                                             |
| Zoom           | Wheel or trackpad around the pointer, + and − at the center. Double-click toggles fit and actual size. 0 fits the window. 1 or **100%** maps a source pixel to a physical display pixel.                                                                                                                     |
| Pan and rotate | Drag or use Shift with the arrows. R rotates clockwise. Shift+R turns the other way.                                                                                                                                                                                                                         |
| Compare        | C pins the current photo on the left and opens a neighbor on the right. Select another thumbnail to change the candidate. Focus or click a pane to operate it. Toggle **Sync zoom & pan** to inspect independently. Linked views share magnification, relative center and rotation. Fit adapts to each pane. |
| Inspect        | I shows the active file, dimensions, color profile, RGB or luminance plot, EXIF, IPTC and XMP.                                                                                                                                                                                                               |
| Full screen    | F requests native full screen with an in-window fallback. Escape leaves full screen, then closes the viewer. Space closes from the canvas.                                                                                                                                                                   |

Viewing and rotation leave the original file, orientation tags and sidecars untouched. Failed decodes show a retry option. Navigation remains available. A failed detail tile leaves the overview visible with a warning.

## Coverage and limits

- The Phase 13 raster formats use the first image or frame. Camera RAW uses embedded JPEG previews in recognized classic TIFF-family and RAF layouts on macOS, or the WIC decoder thumbnail on Windows. The dimensions, 100% view and histogram refer to the available preview. The macOS fields come from that JPEG. Some manufacturers, CR3 containers, small embedded previews and missing codecs limit coverage. Sensor demosaicing and RAW editing are outside this viewer.
- ImageIO reports profile names and converts to 8-bit sRGB. WIC attempts a managed sRGB transform and reports the context or codec fallback. Unsupported profiles may yield approximate colors or an unavailable preview. This is unsuitable for HDR or print proofing. The 256-bin plots use decoded overview pixels, excluding fully transparent pixels. Luminance uses rounded 0.2126 R + 0.7152 G + 0.0722 B on display values. This approximates brightness without linearizing the sensor data.
- Metadata is a bounded, platform-dependent selection of embedded fields. No external XMP files or references are opened. The helper header is under 64 KiB with up to 72 fields. Rust checks dimensions, orientation, group names and four 256-bin arrays. The UI renders strings as text.
- [ADR 0016](adr/0016-image-viewer.md) describes the progressive stages. The browser can show a thumbnail, then an overview up to 1,536 pixels per side, then visible detail. This uses reduced native decodes where supported. It does not stream individual progressive JPEG scans.
- Source limits are 200 MP, 131,072 pixels per side and 512 MiB encoded, or 2 GiB for TIFF. Actual limits depend on the codec. The macOS strip path handles classic uncompressed interleaved unsigned RGB with 8 or 16 bits per sample. It samples rows and converts 16-bit samples to 8-bit display values. Other TIFF layouts and large compressed rasters can exceed native decoder limits.
- The viewer waits 85 ms before issuing new detail requests, with two outstanding per window. Each decoded tile is at most 1,024 × 1,024. A pane keeps up to 12 tiles below 100% and 24 at or above it. On exceptionally large viewports the viewer chooses a coarser level to stay within that bound. The scale remains accurate while the available detail can be lower.
- The filmstrip mounts up to 11 items. After 180 ms up to one previous and one next image of at most 64 MiB each can be prefetched. The two decoded overviews require at most 18 MiB of RGBA pixels combined. No hidden pane requests detail tiles. Speculation shares a single scheduler resource slot. The 256 MiB job budget admits at most two 120 MiB decoders. The preview scheme retains at most 32 MiB of ready PNG data. OS mappings, webview image caches, GPU surfaces and transient copies are separate.
- A child has a four-second deadline, a 12 MiB output bound and either macOS footprint polling or a Windows Job Object memory limit. Polling can miss short spikes. Jobs and PNG access recheck the owning window, snapshot and source identity. The signed helper reads only the brokered file. Windows process limits provide no general filesystem or network confinement.

## Measurements on Apple Silicon

The debug benchmark alternated synthetic files five times and measured the native worker after file open, including process startup and PNG encoding. Each detail sample requested a single full-resolution tile near the center. The overview also generated metadata and histograms. Values exclude directory admission, IPC, display and tile-set completion. The generated checker and gradient compress well.

| Fixture                       | Overview median | Tile median | Peak overview footprint | Peak tile footprint |
| ----------------------------- | --------------: | ----------: | ----------------------: | ------------------: |
| JPEG 6,000 × 4,000            |        168.8 ms |     35.3 ms |                 59.6 MB |             12.0 MB |
| JPEG 10,000 × 6,000           |        191.7 ms |     47.7 ms |                 41.9 MB |             12.0 MB |
| JPEG 10,000 × 10,000          |        268.4 ms |     58.2 ms |                 64.7 MB |             12.2 MB |
| JPEG panorama 40,000 × 2,000  |        123.4 ms |     53.9 ms |                 16.4 MB |             12.2 MB |
| RGB TIFF 10,000 × 10,000      |        309.3 ms |     32.0 ms |                 55.5 MB |             14.9 MB |
| Synthetic RAF with 24 MP JPEG |        169.6 ms |     36.2 ms |              Unmeasured |          Unmeasured |

The benchmark process peaked at 16,449,536 bytes RSS. Separate single launches under macOS `/usr/bin/time -l` measured footprint for the overview and tile (1, 0) at sample 1. The mapped 300 MB TIFF reached 363.4 MB RSS for the overview. Its tile reached 44.4 MB RSS. The original ImageIO crop reached 408.2 MB footprint for the same tile. Reusing the signed executable reduced the median 100 MP JPEG tile latency from 248.9 ms to 58.2 ms in these runs.

| Browser  | Cached switch median / p95 | Zoom median / p95 |
| -------- | -------------------------: | ----------------: |
| Chromium |             33.4 / 50.0 ms |    33.3 / 33.6 ms |
| WebKit   |             33.0 / 44.0 ms |    34.0 / 46.0 ms |

The browser fixture uses test IPC and 1,536 × 1,024 synthetic PNGs with 6,000 × 4,000 source coordinates. Twenty alternating key presses per action measure the caption change with a loaded base image and one subsequent animation frame. Frame scheduling is included. These numbers describe cached interaction, excluding a cold native decode and arrival of higher resolution tiles. Raw timings are in [Chromium](benchmarks/phase14-chromium.json) and [WebKit](benchmarks/phase14-webkit.json).

## Verification

- Run `pnpm check`, `pnpm rust:fmt`, `pnpm rust:lint`, `pnpm rust:test`, `pnpm build` and `pnpm test:e2e --workers=4`. The workspace passed 118 Rust tests, 40 Vitest tests and 88 browser tests. The image scenario also passed separately on both browsers with pointer drag and wheel assertions.
- Run `pnpm viewer:bench` in a normal macOS session. The benchmark creates disposable images and checks the RAW preview, metadata groups and malformed ICC fallback. The native worker regression exercises a clipped edge, known red and luminance bins, invalid requests, corrupt input and unchanged source bytes.
- Run `node scripts/run.mjs cargo build --locked -p explorer-desktop` then `node scripts/smoke.mjs target/debug/explorer-desktop`. The native debug smoke passed, including a real overview, histogram total, half-resolution tile and webview PNG decode.
- The Windows x64 platform library passed cross-target Clippy. The macOS host lacks the MSVC headers for the Windows all-target benchmark dependencies. The [native workflow](../.github/workflows/validate.yml) runs the worker integration test and native smoke on Windows x64 and both Mac architectures. Windows runtime, Intel Mac, physical full-screen transitions, screen readers, GPU memory and real camera and color fidelity corpora remain unverified. Next, qualify Windows 11 codec combinations and long browsing sessions with real high-entropy photos.

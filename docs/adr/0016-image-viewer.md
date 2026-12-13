# ADR 0016 — Read-only viewport tiles

The viewer keeps the existing preview broker, snapshot authorization and cancellation protocol. A version 1 request can ask for a bounded overview with camera data, or one cell of a power-of-two image pyramid. The worker generates cells on demand. The browser applies EXIF orientation and user transforms to a single coordinate system shared by the overview and cells. Keeping the original pixel dimensions separate from the decoded size makes actual size meaningful on high-DPI displays.

Rendering a 100 MP photo into one RGBA surface would require about 381 MiB before any copies. The viewer instead holds a small overview during interaction and requests center-first tiles after motion settles. A macOS measurement showed that cropping an uncompressed TIFF could still expand the whole raster. The helper now reads the relevant rows for supported RGB strips. Other layouts use the native decoder under the existing budget.

Each decode gets a new child and inherited read handle. The macOS broker reuses the signed executable in an owner-only temporary directory. This avoids repeated launch validation overhead without retaining a process that has seen untrusted input. Windows uses WIC and the existing Job Object. The already locked serde_json package serializes the bounded Windows metadata header to match the ImageIO helper. No new external codec, database table or persistent viewer cache is introduced.

The renderer keeps at most two adjacent overviews. The scheduler admits one speculative decode at a time. Keyed image elements move between the hidden and visible sets so the webview can reuse a consumed, single-use PNG. PNGs stay outside JSON. The renderer never receives a source path to open or a write operation.

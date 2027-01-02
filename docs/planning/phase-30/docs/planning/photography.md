# Photography Assistant — offline, no AI

## Requirements
Use deterministic traditional image processing, color science and numerical optimization only. No ML models, AI APIs, network inference or subscription dependency. Preserve original RAW/JPEG/TIFF files; local cache and opt-in sidecar writes only. Support Sony ARW and Fujifilm RAF subject to decoder compatibility. Distinguish embedded JPEG preview from decoded RAW and display analysis provenance.

## Analysis
- EXIF: camera, lens, ISO, shutter, aperture, focal length, capture time; RAW+JPEG pairing and burst grouping.
- RGB/luminance histograms, percentiles, clipping, contrast, color cast, saturation, dominant colors; linear-light calculations and ICC-aware conversions.
- Gray World/White Patch white balance estimates; avoid correcting intentional warm light blindly.
- Laplacian/frequency sharpness, directional blur, wavelet/local variance noise estimates; normalize for resolution and camera where possible.
- Hough lines for horizon and perspective suggestions; composition heuristics, optional manually selected regions. No claims of semantic subject or reliable face/skin detection.
- Perceptual hashing for similar shots; content hashes for exact duplicates. Technical quality scoring with explainable weights, no automatic deletion.

## Lightroom recommendations
Separate technical correction from creative style. Provide editable values, rationale, confidence/limitations, before/after approximate preview, intensity and reset. Support exposure, contrast, highlights, shadows, whites, blacks, temperature, tint, texture, clarity, dehaze, vibrance, saturation, tone curves, HSL, color grading, sharpening/radius/detail/masking, noise reduction, grain, vignette, optics, geometry and crop suggestions where validated. Do not claim every parameter can be reliably inferred or exported. Use bounded rules and calibrated mappings; exposure estimates are heuristic, not ground truth. Skin protection uses manual regions or limited color heuristics, not subject masks.

Styles: Natural, Japanese Film, Korean Portrait, Warm Cafe, Moody Cinematic, Street Documentary, Clean Architecture, Black & White, Vintage Film. Adaptive settings vary per photo; separate correction strength from style strength. Batch consistency must preserve deliberate exposure differences.

Reference matching: histogram matching, Lab statistics, Reinhard transfer and bounded optimization; allow user-selected regions. Different lighting and subject matter limit fidelity. Do not promise identical Lightroom rendering.

## Gallery workflow
Ratings/color labels, fullscreen, compare, contact sheets, focus inspection/peaking, zebra and false color, palette extraction, best-shot suggestions, SD import with checksums, backup verification, camera/lens statistics, preset library and comparison. No source deletion by default.

## Integration
Copy human-readable settings; export validated Lightroom XMP Develop presets; optional photo-specific XMP sidecars with backup, merge/conflict preview and explicit approval. Never edit Lightroom catalog directly. Explore supported plugin interfaces only after compatibility audit. Test actual import and round-trip on supported Lightroom versions and RAW/JPEG; preserve unknown metadata and existing adjustments. Preview is approximate because Adobe profiles and processing differ. Unsupported parameters must be omitted or flagged, not silently invented.

## Candidate dependencies
image, imageproc, rawler or LibRaw, kamadak-exif, palette, rayon, rustfft, nalgebra, argmin, quick-xml, wgpu, rusqlite. Audit licensing, supported formats, maintenance, color management, security and compatibility before selection.

## Acceptance tests
Golden image fixtures for clipping, exposure, color cast, sharpness and noise; synthetic known transforms; RAW/JPEG provenance; malformed metadata; ICC profiles; deterministic outputs; batch cancellation; cache invalidation; source hashes unchanged; XMP schema/escaping and real Lightroom import; existing sidecar preserved on cancel/failure; visual regression in both themes; memory and throughput benchmarks on representative RAW collections. Use licensed or synthetic fixtures. Document calibration errors and unsupported settings.

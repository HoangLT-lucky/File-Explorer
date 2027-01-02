# Anti-AI-slop design rules

- Use the existing native/platform UI conventions and shared components; avoid gratuitous gradients, cards, shadows and oversized headings.
- Proposed spacing scale: 4, 8, 12, 16, 24, 32 logical pixels. Validate against existing tokens before adoption.
- Semantic colors: surface, elevated surface, text, muted text, border, accent, success, warning, danger, focus. Never encode status only by color. Target WCAG AA contrast.
- Use a single consistent icon family; prefer native platform symbols where supported. Pair ambiguous icons with accessible labels. Suggested semantic names: folder, image, hard-drive, chart-pie, activity, settings, trash-2, shield-alert, x-circle. Map to the actual installed icon set.
- Liquid glass is optional for navigation chrome, not dense tables, charts or destructive dialogs. Provide opaque fallback.
- Motion defaults: 120–200 ms for small transitions, no mandatory animation, respect reduced motion.
- Tables support sorting, keyboard focus, selection, resizing and virtualization where necessary. Charts use stable colors, units, legends and readable tooltips; provide textual summaries.
- Dialogs restore focus, explain consequences, distinguish cancel from destructive actions and prevent duplicate submission.
- Protected system files must never be force-deleted. Enforce safety in Rust backend, not just UI. Resolve paths and revalidate identity before mutation; handle symlinks safely. Prefer recoverable trash when supported.
- Process actions must revalidate PID and process identity, block protected targets and distinguish graceful quit from force quit. Never imply success before backend confirmation.
- Photography metadata changes must be explicit; prefer sidecars where compatible and never silently overwrite RAW originals.

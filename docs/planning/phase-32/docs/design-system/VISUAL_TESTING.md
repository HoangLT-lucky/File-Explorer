# Automated visual and functional testing

1. Capture baseline screenshots before changes; use deterministic fixtures and disable nondeterministic animation.
2. Test light/dark, supported display scaling, narrow/wide windows, empty/loading/error states, long filenames and keyboard-only navigation.
3. Check sidebar, toolbar visibility, tabs, icons, menus, dialogs, chart legends, treemap labels, settings and gallery.
4. Use temporary test directories and synthetic processes for destructive action tests; never run cleanup tests on real user files or terminate system processes.
5. Verify protected targets remain blocked even through direct backend calls; test stale identities, symlinks, permission failures and cancellation.
6. Compare screenshots against reviewed baselines; manually review meaningful differences. Measure large directory and thumbnail performance against pre-change baseline.
7. Record test commands, platform, results, screenshots and known failures. Do not mark a phase complete without evidence.

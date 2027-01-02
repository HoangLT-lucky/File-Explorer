# Storage design verification
- Check chart math against deterministic fixtures (empty disk, nearly full disk, unknown capacity, partial scan, multiple volumes, tiny treemap nodes, overlapping categories, sparse files, links, snapshots/unavailable metadata). Every chart must report its metric and denominator; no false totals.
- Compare dark/light, glass/solid, reduced motion, high contrast, font scaling, keyboard focus, tree/table equivalents, long names and small windows. Specifically verify treemap labels and focus/selection contrast in dark mode.
- Exercise rapid drive changes, removal, refresh, cancellation, errors, permission denial and repeated folder drill-down. No stale job contaminates selected volume.
- Verify volume selection, breadcrumb, scope and metric stay consistent across views; filters and sorting cannot trigger mutations.
- Verify exact byte displays, decimal/binary units, scan status, and unknown values; never animate unmeasured progress or present estimated reclaimed bytes as actual.
- Test large trees/tables and concurrent scanning, measurement on supported hardware, idle CPU/GPU, resize and scroll responsiveness. Compare to existing baseline. Respect shared 60fps target when hardware supports it; degrade optional motion when necessary.
- Test protected/system scopes, symlinks, stale file identities, overlapping candidates, duplicates, permissions and cancellation using synthetic fixtures; assert backend rejects unsafe mutation independently of UI.
- Test cleanup partial successes, recoverable trash where supported, failure reporting and actual observed capacity changes. Do not use real user files in destructive test suites.
- Mark coverage for all STO-EL records and record actual test evidence; no production tests were run by this specification.

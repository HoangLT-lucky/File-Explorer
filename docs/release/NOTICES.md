# Third-party notices for 0.3.0

The candidate packages include **ThirdPartyNotices.txt**. On macOS see File Explorer.app → Contents → Resources. The [notice generator](../../scripts/release-notices.mjs) collects project asset credits, archive and preview notices, declared licenses, and the top-level license and attribution files found in installed source packages. Identical texts share a list of package names. Package roots and private profile paths are omitted.

- [Declared licenses](../THIRD_PARTY_LICENSES.tsv) covers 589 external Rust packages and 285 JavaScript packages including tooling and other platforms.
- [Preview notices](../PREVIEW_NOTICES.txt) and [archive notices](../ARCHIVE_NOTICES.txt) include parser and codec terms.
- [Visual asset credits](../../apps/desktop/src/ui-assets/README.txt) identify original artwork, the adapted Micah avatars by Micah Lanier under CC BY 4.0, Phosphor paths and Fluent artwork. See [Phosphor](../../apps/desktop/src/ui-assets/phosphor.txt), [Fluent Emoji](../../apps/desktop/src/ui-assets/fluent-emoji.txt) and [Fluent System Icons](../../apps/desktop/src/ui-assets/fluent-system.txt).
- [Project license](../../LICENSE) applies to the project itself.

The updated inventory covers 589 Cargo dependencies including optional features and six production npm packages. The bundle includes 303 distinct texts. Two r-efi releases supply MIT terms in AUTHORS. The [supplemental source map](../licenses/sources.json) records another 47 exact package versions. It points to upstream license files at the package commits, common MIT terms for the winapi family, and the standard MPL 2.0 text for selectors and htmlescape. The objc2 entry includes its upstream Apple SDK caveat and the referenced MIT terms. No package in this inventory lacks a matching text. The generator stops on a future uncovered package.

Before public distribution, review actual linked components, nested vendored libraries, source availability obligations and artwork. Preserve the [Cargo lockfile](../../Cargo.lock) and corresponding source archives for the released revision. License text coverage alone does not establish legal clearance.

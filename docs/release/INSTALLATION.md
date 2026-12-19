# Installation and troubleshooting

**0.3.0 is an internal test candidate.** Use an isolated test account with disposable files. These builds share the application identifier with earlier copies. Preserve the entire profile with the app closed before changing versions. There is no tested downgrade procedure.

## macOS

1. Choose the ARM64 image for Apple silicon or x86_64 for Intel. The declared minimum is macOS 14. Check the [platform report](../PHASE25_VALIDATION.md) for the systems actually exercised.
2. In the package directory run `shasum -a 256 -c SHA256SUMS`. The full check requires both architectures’ DMGs and ZIPs. For a single download, run `shasum -a 256 <filename>` and compare the corresponding line. A matching local manifest checks integrity but cannot establish publisher identity.
3. For a trusted, verified release, open the DMG, drag File Explorer to Applications and eject the disk. Launch it and grant access only to folders you intend to use. The current internal builds use ad-hoc signatures. If macOS blocks launch, stop. Do not remove quarantine or disable Gatekeeper.
4. To remove the app, quit and move the application bundle to Trash. This leaves local settings, journals and derived data in place.

## Windows 11

These are prospective steps. There is no verified Windows installer in this candidate. On a disposable Windows 11 system choose the matching x64 or ARM64 installer. Compare `Get-FileHash -Algorithm SHA256 .\installer.exe` with the trusted release manifest and verify the expected publisher with `Get-AuthenticodeSignature .\installer.exe`. Substitute the actual file name. Stop if the signature or publisher is wrong. The planned per-user installer may need network access for WebView2. Launch from Start. Use Settings → Apps → Installed apps to uninstall.

## Troubleshooting

| Symptom                                     | What to do                                                                                                                                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop unavailable                         | Launch the bundled app. A browser-only Vite page cannot access native files. Close a second instance and check profile permissions and free space.                                             |
| Missing files or an empty listing           | Clear text filters, check hidden-file settings, refresh the active pane and confirm the volume is mounted. Check OS privacy permissions.                                                       |
| Search misses content                       | Check the folder and exclusions. Use direct search, then refresh or rebuild the index. An operating-system index can omit files.                                                               |
| Empty preview or no thumbnails              | Check that the file is resident and supported. Try a small local image. A codec, resource limit, password or damaged input can prevent decoding.                                               |
| Partial transfer or disconnected drive      | Stop new writes. Reconnect, check the original and destination and read **File operations → View journal**. Preserve partial files and inspect Trash before retrying.                          |
| Damaged profile or repeated startup failure | Quit all instances and preserve the complete application data directory including SQLite sidecars and recovery generations. Work on a copy. See [recovery guidance](../PHASE23_VALIDATION.md). |
| Missing panels or controls                  | Exit full screen, show the sidebar or preview and select **Settings → Restore default layout**. Check lower sidebar items by scrolling.                                                        |

When reporting a fault include app version, OS build, CPU architecture, steps, expected and observed behavior and whether the location was removable or remote. Redact names, paths, queries and document contents.

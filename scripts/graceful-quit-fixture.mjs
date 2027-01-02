// macOS opt-in integration test. Takes no application, process or identity as input.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './tooling.mjs';

if (process.platform !== 'darwin') throw Error('Requires a macOS desktop session');
const fixture = mkdtempSync(join(tmpdir(), 'explorer-quit-'));
try {
  const contents = join(fixture, 'Disposable.app', 'Contents');
  const binary = join(contents, 'MacOS', 'Disposable');
  const probe = join(fixture, 'probe');
  mkdirSync(join(contents, 'MacOS'), { recursive: true });
  writeFileSync(
    join(contents, 'Info.plist'),
    `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>dev.fileexplorer.DisposableQuitFixture</string>
<key>CFBundleExecutable</key><string>Disposable</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleName</key><string>Disposable</string>
</dict></plist>`,
  );
  const dialog = process.argv[2] === '--dialog';
  const sources = dialog
    ? [['quit_dialog.m', binary]]
    : [
        ['quit_app.m', binary],
        ['quit_probe.m', probe],
      ];
  for (const [file, out] of sources) {
    execFileSync('/usr/bin/clang', [
      '-fobjc-arc',
      '-Wall',
      '-Wextra',
      '-Werror',
      '-framework',
      'AppKit',
      '-framework',
      'Security',
      join(root, 'crates/platform/tests/fixtures', file),
      '-o',
      out,
    ]);
  }
  if (dialog) {
    const log = join(fixture, 'dialog.log');
    writeFileSync(log, '');
    execFileSync('/usr/bin/open', ['-n', '-W', '--stdout', log, join(fixture, 'Disposable.app')]);
    const report = readFileSync(log, 'utf8');
    if (!report.includes('cancellation verified'))
      throw Error('Native confirmation check failed. ' + report);
    console.log(report.trim());
  } else
    execFileSync(
      probe,
      ['--stall-fixture', '--restart-fixture'].includes(process.argv[2])
        ? [binary, process.argv[2]]
        : [binary],
      { stdio: 'inherit' },
    );
} finally {
  rmSync(fixture, { recursive: true, force: true });
}

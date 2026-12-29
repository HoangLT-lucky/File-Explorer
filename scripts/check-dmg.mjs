// Verify the copy a user would drag from the disk image, on an interactive Mac.
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { attachImage, detachImage } from './disk-image.mjs';
import { macTransports } from './release-config.mjs';
import { run, root } from './tooling.mjs';

if (process.platform !== 'darwin' || process.argv.length !== 3)
  throw Error('Expected a Mac package directory');
const source = resolve(process.argv[2]);
const { image, archive, version, architecture } = macTransports(
  readdirSync(source),
  readFileSync(join(source, 'SHA256SUMS'), 'utf8'),
);
run('shasum', ['-a', '256', '-c', 'SHA256SUMS'], { cwd: source });
const scratch = mkdtempSync(join(tmpdir(), 'explorer-install-'));
const mount = join(scratch, 'mount');
const app = join(scratch, 'File Explorer.app');
mkdirSync(mount);
let attached;
try {
  attached = attachImage(join(source, image), mount).device;
  run('ditto', [join(mount, 'File Explorer.app'), app]);
  detachImage(attached);
  attached = undefined;
  run('codesign', ['--verify', '--deep', '--strict', app]);
  const unpacked = join(scratch, 'unpacked');
  run('ditto', ['-x', '-k', join(source, archive), unpacked]);
  const zipApp = join(unpacked, 'File Explorer.app');
  run('codesign', ['--verify', '--deep', '--strict', zipApp]);
  run('diff', ['-qr', app, zipApp]);
  run('cmp', [
    join(source, 'ThirdPartyNotices.txt'),
    join(app, 'Contents/Resources/ThirdPartyNotices.txt'),
  ]);
  run('codesign', ['-dv', '--verbose=2', app]);
  run('plutil', ['-p', join(app, 'Contents/Info.plist')]);
  const binary = join(app, 'Contents/MacOS/explorer-desktop');
  const read = (command, args) =>
    run(command, args, { stdio: 'pipe', encoding: 'utf8' }).stdout.trim();
  const plist = join(app, 'Contents/Info.plist');
  const field = (key) => read('plutil', ['-extract', key, 'raw', '-o', '-', plist]);
  if (
    field('CFBundleShortVersionString') !== version ||
    field('CFBundleIdentifier') !== 'dev.fileexplorer.desktop' ||
    read('lipo', ['-archs', binary]) !== architecture
  )
    throw Error('Package version, identifier or architecture mismatch');
  run('file', [binary]);
  run(process.execPath, ['scripts/smoke.mjs', binary]);
  copyFileSync(join(root, 'artifacts/native-smoke.json'), join(source, 'installed-smoke.json'));
} finally {
  if (attached) detachImage(attached);
  rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
}

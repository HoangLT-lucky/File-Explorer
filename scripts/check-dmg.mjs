// Verify the copy a user would drag from the disk image, on an interactive Mac.
import { mkdtempSync, mkdirSync, readdirSync, rmSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { attachImage, detachImage } from './disk-image.mjs';
import { run, root } from './tooling.mjs';

if (process.platform !== 'darwin' || process.argv.length !== 3)
  throw Error('Expected a Mac package directory');
const source = resolve(process.argv[2]);
const images = readdirSync(source).filter((f) => f.endsWith('.dmg'));
if (images.length !== 1) throw Error('Expected exactly one disk image');
run('shasum', ['-a', '256', '-c', 'SHA256SUMS'], { cwd: source });
const scratch = mkdtempSync(join(tmpdir(), 'explorer-install-'));
const mount = join(scratch, 'mount');
const app = join(scratch, 'File Explorer.app');
mkdirSync(mount);
let attached;
try {
  attached = attachImage(join(source, images[0]), mount).device;
  run('ditto', [join(mount, 'File Explorer.app'), app]);
  detachImage(attached);
  attached = undefined;
  run('codesign', ['--verify', '--deep', '--strict', app]);
  run('codesign', ['-dv', '--verbose=2', app]);
  run('plutil', ['-p', join(app, 'Contents/Info.plist')]);
  const binary = join(app, 'Contents/MacOS/explorer-desktop');
  run('file', [binary]);
  run(process.execPath, ['scripts/smoke.mjs', binary]);
  copyFileSync(join(root, 'artifacts/native-smoke.json'), join(source, 'installed-smoke.json'));
} finally {
  if (attached) detachImage(attached);
  rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
}

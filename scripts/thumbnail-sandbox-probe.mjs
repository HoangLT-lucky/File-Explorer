import { closeSync, mkdirSync, mkdtempSync, openSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root } from './tooling.mjs';

if (process.platform !== 'darwin') throw new Error('The App Sandbox probe requires macOS');
const directory = mkdtempSync(join(tmpdir(), 'explorer-sandbox-probe-'));
const native = join(root, 'crates/platform/native');
const binary = join(directory, 'probe');
const input = join(directory, 'input');
const artifactDir = join(root, 'artifacts');
mkdirSync(artifactDir, { recursive: true });
const outsideDirectory = mkdtempSync(join(artifactDir, 'sandbox-canary-'));
const outside = join(outsideDirectory, 'canary');
const output = join(outsideDirectory, 'unexpected-write');
const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.status !== 0)
    throw result.error ?? Error(`${command} exited with ${result.status ?? result.signal}`);
};
try {
  run('/usr/bin/clang', [
    '-Werror',
    '-Wall',
    '-Wextra',
    `-Wl,-sectcreate,__TEXT,__info_plist,${join(native, 'thumbnail-info.plist')}`,
    join(native, 'thumbnail-sandbox-probe.c'),
    '-o',
    binary,
  ]);
  run('/usr/bin/codesign', [
    '--force',
    '--sign',
    '-',
    '--identifier',
    'dev.fileexplorer.thumbnail-helper',
    '--entitlements',
    join(native, 'thumbnail-sandbox.plist'),
    binary,
  ]);
  writeFileSync(input, 'Thumbnail input');
  writeFileSync(outside, 'Disposable canary');
  const fd = openSync(input, 'r');
  try {
    run(binary, [outside, output], { env: {}, stdio: [fd, 'inherit', 'inherit'], timeout: 5000 });
  } finally {
    closeSync(fd);
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
  rmSync(outsideDirectory, { recursive: true, force: true });
}

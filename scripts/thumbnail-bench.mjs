import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { run } from './tooling.mjs';

if (process.platform !== 'darwin' || process.argv.length !== 3) {
  throw new Error('Usage on macOS: pnpm thumbnail:bench <image-directory>');
}
const scratch = mkdtempSync(join(tmpdir(), 'explorer-thumbnail-bench-'));
try {
  run('cargo', [
    'run',
    '--release',
    '--locked',
    '-p',
    'explorer-desktop',
    '--',
    '--thumbnail-benchmark',
    resolve(process.argv[2]),
    scratch,
  ]);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

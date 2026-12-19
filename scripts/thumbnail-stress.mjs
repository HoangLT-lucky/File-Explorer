import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { root, run } from './tooling.mjs';

// Use a generated directory so the test cannot select, index or modify personal photographs.
if (process.argv.length !== 3) throw Error('Supply a native desktop binary');
const binary = resolve(process.argv[2]);
const evidence = join(root, 'artifacts');
mkdirSync(evidence, { recursive: true });
const folder = mkdtempSync(join(evidence, 'thumbnail-stress-'));
try {
  for (let i = 0; i < 1024; i++)
    copyFileSync(
      join(root, 'apps/desktop/src-tauri/icons/icon.png'),
      join(folder, 'img-' + i + '.png'),
    );
  run(process.execPath, ['scripts/smoke.mjs', binary, folder]);
  const report = JSON.parse(readFileSync(join(evidence, 'native-smoke.json'), 'utf8'));
  const sample = report.thumbnailScroll;
  assert.equal(sample.items, 1024);
  assert.equal(sample.frames, 90);
  assert.ok(sample.first_image_ms >= 0 && sample.p95_ms > 0);
  writeFileSync(join(evidence, 'thumbnail-stress.json'), JSON.stringify(report, null, 2) + '\n');
} finally {
  rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
}

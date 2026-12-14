import { join } from 'node:path';
import { root, run } from './tooling.mjs';
run(
  'cargo',
  ['build', '--locked', '--release', '-p', 'explorer-infrastructure', '--example', 'search-bench'],
  { stdio: ['ignore', 2, 2] },
);
const mac = process.platform === 'darwin';
const exe = join(
  root,
  'target',
  'release',
  'examples',
  process.platform === 'win32' ? 'search-bench.exe' : 'search-bench',
);
const sizes = process.argv.includes('--quick') ? [100000] : [100000, 1000000, 10000000];
for (const size of sizes) {
  for (const args of [[], ['--catalog']]) {
    const result = run(
      mac ? '/usr/bin/time' : exe,
      [...(mac ? ['-l', exe] : []), String(size), ...args],
      { encoding: 'utf8', stdio: 'pipe' },
    );
    const rss = result.stderr.match(/(\d+)\s+maximum resident set size/);
    console.log(
      JSON.stringify({ ...JSON.parse(result.stdout), peak_rss_bytes: rss ? Number(rss[1]) : null }),
    );
  }
}

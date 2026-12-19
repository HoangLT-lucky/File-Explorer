// macOS only. Use one uniquely named disposable disk image. Never detach other media.
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { attachImage, detachImage, blankImage } from './disk-image.mjs';
import { environment, root } from './tooling.mjs';

if (process.platform !== 'darwin') throw Error('This fixture requires macOS');
const name = 'FE' + randomUUID().slice(0, 8);
mkdirSync(join(root, 'artifacts'), { recursive: true });
const directory = mkdtempSync(join(root, 'artifacts', 'mount-smoke-'));
const image = join(directory, 'fixture.dmg');
const mount = '/Volumes/' + name;
const app = spawn(resolve(process.argv[2] ?? 'target/release/explorer-desktop'), ['--smoke-test'], {
  env: {
    ...environment(),
    EXPLORER_SMOKE_DIRECTORY: directory,
    EXPLORER_SMOKE_HOLD: '1',
    EXPLORER_SEARCH_PROBE: '1',
    EXPLORER_MOUNT_PROBE: '1',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const closed = once(app, 'close');
let log = '';
for (const stream of [app.stdout, app.stderr])
  stream.on('data', (data) => {
    log += String(data);
  });
async function waitFor(match) {
  for (let i = 0; i < 200 && app.exitCode === null; i++) {
    for (const line of log.split('\n')) {
      let fields;
      try {
        fields = JSON.parse(line).fields;
      } catch {
        continue;
      }
      if (fields && match(fields)) return fields;
    }
    await delay(100);
  }
  throw Error(
    'Native volume probe timed out. Events: ' +
      [...log.matchAll(/"event":"([^"]+)/g)].map((match) => match[1]).join(', '),
  );
}
let attached;
try {
  // The monitor starts with storage. Allow a baseline snapshot independently of WebKit frames.
  await waitFor((f) => f.event === 'storage.ready');
  await delay(2200);
  blankImage(name, image);
  const { device, output: result } = attachImage(image);
  attached = device;
  if (!attached || !result.split('\n').some((line) => line.trimEnd().endsWith(mount)))
    throw Error('Unexpected image mount point');
  const arrival = await waitFor((f) => f.event === 'volume.probe' && f.added && f.hints);
  if (process.argv.includes('--disk-full')) {
    execFileSync(
      'cargo',
      [
        'test',
        '--locked',
        '--offline',
        '-p',
        'explorer-platform',
        '--test',
        'operations',
        'disposable_full_volume',
        '--',
        '--ignored',
        '--exact',
      ],
      {
        env: { ...environment(), EXPLORER_TEST_SMALL_MOUNT: mount },
        stdio: 'inherit',
      },
    );
  }
  detachImage(attached);
  attached = undefined;
  const removal = await waitFor(
    (f) => f.event === 'volume.probe' && f.removed && f.hints > arrival.hints,
  );
  console.log({ arrival, removal });
} finally {
  app.kill();
  await closed;
  if (attached) detachImage(attached);
  rmSync(directory, { recursive: true, force: true });
}

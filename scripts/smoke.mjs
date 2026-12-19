import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { environment, root } from './tooling.mjs';
const binary = resolve(
  process.argv[2] ??
    join(
      root,
      'target/release',
      process.platform === 'win32' ? 'explorer-desktop.exe' : 'explorer-desktop',
    ),
);
mkdirSync(join(root, 'artifacts'), { recursive: true });
// Search policy excludes system temp trees. Only use the isolated, generated profile.
const profile = mkdtempSync(join(root, 'artifacts', 'search-smoke-'));
const started = performance.now();
const child = spawn(binary, ['--smoke-test'], {
  env: {
    ...environment(),
    EXPLORER_SMOKE_DIRECTORY: profile,
    EXPLORER_SEARCH_PROBE: '1',
    ...(process.argv[3] ? { EXPLORER_THUMBNAIL_SMOKE_DIRECTORY: resolve(process.argv[3]) } : {}),
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
child.stdout.on('data', (chunk) => {
  output += String(chunk);
});
child.stderr.on('data', (chunk) => {
  output += String(chunk);
});
const timer = setTimeout(() => {
  child.kill();
}, 30_000);
child.on('error', (error) => {
  clearTimeout(timer);
  console.error(error.message);
  process.exitCode = 1;
});
child.on('close', (code) => {
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  clearTimeout(timer);
  const events = output.split('\n').flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
  const ready = events.some((event) => event.fields?.event === 'frontend.ready');
  const storageReady = events.some((event) => event.fields?.event === 'storage.ready');
  const start = events.some((event) => event.fields?.event === 'foundation.start');
  const shellProbe = events.find((event) => event.fields?.event === 'shell.probe')?.fields;
  const thumbnailScroll = events.find(
    (event) => event.fields?.event === 'thumbnail.scroll',
  )?.fields;
  const searchProbe = events.find((event) => event.fields?.event === 'search.probe')?.fields;
  const volumeSubscription = events.find(
    (event) => event.fields?.event === 'volume.subscription',
  )?.fields;
  const report = {
    searchProbe,
    volumeSubscription,
    thumbnailScroll,
    shellProbe,
    platform: process.platform,
    // An Intel binary can run under translation on an Apple silicon host.
    runnerArchitecture: process.arch,
    architecture:
      process.platform === 'darwin'
        ? execFileSync('lipo', ['-archs', binary], { encoding: 'utf8' }).trim()
        : process.arch,
    exitCode: code,
    start,
    ready,
    storageReady,
    durationMs: Math.round(performance.now() - started),
  };
  writeFileSync(join(root, 'artifacts/native-smoke.json'), JSON.stringify(report, null, 2));
  writeFileSync(join(root, 'artifacts/native-smoke.log'), output);
  console.log(report);
  if (
    code !== 0 ||
    !ready ||
    !start ||
    !storageReady ||
    !shellProbe?.passed ||
    !searchProbe?.hits ||
    ![process.platform === 'win32' ? 'Windows Search' : 'Spotlight', 'Direct fallback'].includes(
      searchProbe.source,
    ) ||
    !volumeSubscription?.registered ||
    (process.argv[3] && !thumbnailScroll)
  ) {
    console.error(output);
    process.exitCode = 1;
  }
});

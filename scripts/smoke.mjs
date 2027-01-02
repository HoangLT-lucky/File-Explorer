import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { environment, root } from './tooling.mjs';
const target = resolve(
  process.argv[2] ??
    join(
      root,
      'target/release',
      process.platform === 'win32' ? 'explorer-desktop.exe' : 'explorer-desktop',
    ),
);
// Launch a packaged Mac app the same way Finder does. Executable probes
// still spawn the binary directly, including Windows and debug builds.
const bundle = process.platform === 'darwin' && target.endsWith('.app');
const binary = bundle ? join(target, 'Contents/MacOS/explorer-desktop') : target;
mkdirSync(join(root, 'artifacts'), { recursive: true });
// Search policy excludes system temp trees. Only use the isolated, generated profile.
const profile = mkdtempSync(join(root, 'artifacts', 'search-smoke-'));
const shutdownProbe = process.env.EXPLORER_SHUTDOWN_PROBE === '1';
const overrides = {
  EXPLORER_SMOKE_DIRECTORY: profile,
  EXPLORER_SEARCH_PROBE: '1',
  ...(shutdownProbe ? { EXPLORER_SHUTDOWN_PROBE: '1' } : {}),
  ...(process.argv[3] ? { EXPLORER_THUMBNAIL_SMOKE_DIRECTORY: resolve(process.argv[3]) } : {}),
};
const logs = ['stdout.log', 'stderr.log'].map((name) => join(profile, name));
if (bundle) for (const log of logs) writeFileSync(log, '');
const started = performance.now();
const child = bundle
  ? spawn(
      '/usr/bin/open',
      [
        '-n',
        '-W',
        ...Object.entries(overrides).flatMap(([key, value]) => ['--env', key + '=' + value]),
        '--stdout',
        logs[0],
        '--stderr',
        logs[1],
        target,
        '--args',
        '--smoke-test',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )
  : spawn(binary, ['--smoke-test'], {
      env: { ...environment(), ...overrides },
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
  clearTimeout(timer);
  if (bundle) output += '\n' + logs.map((log) => readFileSync(log, 'utf8')).join('\n');
  // A killed launcher cannot confirm that the app has stopped using this directory.
  if (!bundle || code === 0) rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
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
  // open -W reports the launcher's exit status. Require the app's final
  // storage checkpoint as well as the renderer and shell checks.
  const cleanShutdown = events.some((event) => event.fields?.event === 'recovery.shutdown');
  const drained = events.find((event) => event.fields?.event === 'shutdown.drained')?.fields;
  const report = {
    ...(shutdownProbe ? { drained, cleanShutdown } : {}),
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
    ...(bundle
      ? { launcher: 'Launch Services', launcherExitCode: code, cleanShutdown }
      : { exitCode: code }),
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
    (bundle && !cleanShutdown) ||
    (shutdownProbe && (!cleanShutdown || drained?.windows !== 2 || drained.cancel !== false)) ||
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

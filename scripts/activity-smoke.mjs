// Launch only a disposable native profile. Retain stage names and timing, never raw logs.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { environment, root } from './tooling.mjs';

const target = resolve(
  process.argv[2] ??
    join(
      root,
      'target/release',
      process.platform === 'win32' ? 'explorer-desktop.exe' : 'explorer-desktop',
    ),
);
const expected = [
  'ActivityOverview',
  'ActivityProcesses',
  'ActivityApplications',
  'ActivityStartup',
  'ActivityDiagnostics',
  'ActivityHistory',
  'ActivityTasks',
  'ActivityComplete',
];
const directory = mkdtempSync(join(tmpdir(), 'explorer-activity-'));
const env = environment();
delete env.EXPLORER_SMOKE_HOLD;
delete env.EXPLORER_PERF;
delete env.EXPLORER_THUMBNAIL_SMOKE_DIRECTORY;
delete env.EXPLORER_SHUTDOWN_PROBE;
env.EXPLORER_LOG_LEVEL = 'info';
env.EXPLORER_ACTIVITY_PROBE = '1';
env.EXPLORER_SMOKE_DIRECTORY = directory;
const stages = [];
const events = new Set();
const started = performance.now();
try {
  const child = spawn(target, ['--smoke-test'], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 30000,
  });
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) => {
      let fields;
      try {
        fields = JSON.parse(line)?.fields;
      } catch {
        return;
      }
      if (!fields) return;
      if (fields.event === 'smoke.stage')
        stages.push(expected.includes(fields.stage) ? fields.stage : 'UnexpectedStage');
      if (['storage.ready', 'frontend.ready', 'frontend.timeout'].includes(fields.event))
        events.add(fields.event);
    });
  }
  const exitCode = await new Promise((accept, reject) => {
    child.once('error', reject);
    child.once('close', accept);
  });
  const passed =
    exitCode === 0 &&
    events.has('storage.ready') &&
    events.has('frontend.ready') &&
    !events.has('frontend.timeout') &&
    stages.length === expected.length &&
    expected.every((stage, i) => stage === stages[i]);
  const report = {
    platform: process.platform,
    runnerArchitecture: process.arch,
    stages,
    events: [...events],
    durationMs: Math.round(performance.now() - started),
    exitCode,
    passed,
  };
  mkdirSync(join(root, 'artifacts'), { recursive: true });
  writeFileSync(
    join(root, 'artifacts/activity-smoke.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(JSON.stringify(report));
  if (!passed) process.exitCode = 1;
} finally {
  rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
}

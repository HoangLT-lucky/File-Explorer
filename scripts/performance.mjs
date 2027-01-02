// macOS native release probe. Run on an otherwise idle desktop, with no other WebKit launches.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { root } from './tooling.mjs';

if (process.platform !== 'darwin')
  throw Error('This process sampler and image fixture require macOS');
const binary = resolve(
  process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? 'target/release/explorer-desktop',
);
const scratch = mkdtempSync(join(tmpdir(), 'explorer-perf-'));
const dir = join(scratch, 'd1');
const quick = process.argv.includes('--quick');
const idle = process.argv.includes('--idle');
const activity = process.argv.includes('--activity');
if (idle && activity) throw Error('Choose one measurement mode');
function processes() {
  return execFileSync('ps', ['-axo', 'pid=,ppid=,rss=,time=,comm='], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((line) => {
      const [pid, parent, kib, time, ...command] = line.trim().split(/\s+/);
      const cpu = time.split(':').reduce((n, t) => 60 * n + Number(t), 0);
      return {
        pid: Number(pid),
        parent: Number(parent),
        kib: Number(kib),
        cpu,
        webkit: /com\.apple\.WebKit\.(WebContent|GPU|Networking)/.test(command.join(' ')),
      };
    });
}
async function launch(mode) {
  const sustained = mode === 'idle' || mode === 'activity';
  const profile = sustained ? join(scratch, 'idle') : join(scratch, 'profile');
  const observe = mode !== 'launch';
  const existing = new Set(observe ? processes().map((p) => p.pid) : []);
  const start = performance.now();
  const env = { ...process.env };
  delete env.EXPLORER_SMOKE_HOLD;
  const child = spawn(binary, ['--smoke-test'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...env,
      EXPLORER_SMOKE_DIRECTORY: profile,
      EXPLORER_THUMBNAIL_SMOKE_DIRECTORY: dir,
      EXPLORER_PERF: mode === 'idle' ? 'launch' : mode,
      ...(observe ? { EXPLORER_SMOKE_HOLD: '1' } : {}),
    },
  });
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  const metrics = {};
  let ready,
    storage,
    peakKiB = 0,
    hostPeakKiB = 0,
    helpers = 0,
    first,
    last,
    stableHelpers = true,
    finished = false;
  function measure() {
    const rows = processes();
    const host = rows.find((p) => p.pid === child.pid);
    if (!host) return;
    const candidates = rows.filter((p) => p.webkit && !existing.has(p.pid));
    const group = [host, ...candidates, ...rows.filter((p) => p.parent === child.pid && !p.webkit)];
    const kib = group.reduce((n, p) => n + p.kib, 0);
    peakKiB = Math.max(kib, peakKiB);
    helpers = Math.max(helpers, candidates.length);
    hostPeakKiB = Math.max(hostPeakKiB, host.kib);
    if (sustained && ready && performance.now() - start - ready >= 5000) {
      last = {
        ms: performance.now() - start,
        hostKiB: host.kib,
        kib,
        cpu: group.reduce((n, p) => n + p.cpu, 0),
        hostCpu: host.cpu,
        helpers: candidates
          .map((p) => p.pid)
          .sort()
          .join(),
      };
      first ??= last;
      if (first.helpers !== last.helpers || !last.helpers) stableHelpers = false;
      if (last.ms - first.ms >= 60000) {
        finished = true;
        child.kill();
      }
    }
  }
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) => {
      let fields;
      try {
        fields = JSON.parse(line).fields;
      } catch {
        return;
      }
      if (fields?.event === 'frontend.ready') ready = performance.now() - start;
      if (fields?.event === 'storage.ready') storage = performance.now() - start;
      if (fields?.event === 'performance.sample') {
        (metrics[fields.metric] ??= []).push(...JSON.parse(fields.micros));
        console.error(fields.metric, metrics[fields.metric].length);
      }
      if (fields?.event?.endsWith('failed') || fields?.event?.endsWith('timeout'))
        console.error(fields.event);
    });
  }
  const sampler = observe ? setInterval(measure, sustained ? 1000 : 100) : undefined;
  const timer = setTimeout(() => child.kill(), 90000);
  const { code, signal } = await done.finally(() => {
    clearInterval(sampler);
    clearTimeout(timer);
  });
  if (metrics.Failed) console.error(JSON.stringify(metrics));
  if (!ready || !storage || (!finished && code !== 0) || metrics.Failed)
    throw Error(JSON.stringify({ code, signal, ready, storage, stage: metrics.Failed?.[0] }));
  if (
    mode === 'audit' &&
    (['Status', 'Page', 'Browse', 'Cancel', 'Thumbnail', 'Switch', 'Navigation', 'Cached'].some(
      (metric) => metrics[metric]?.length !== 30,
    ) ||
      metrics.Scroll?.length !== 180)
  )
    throw Error('Incomplete probe');
  const result = {
    mode,
    ready,
    storage,
    ...(observe ? { peakKiB, hostPeakKiB, helpers, metrics } : {}),
  };
  if (sustained) {
    if (!finished) throw Error('Short measurement window');
    const seconds = (last.ms - first.ms) / 1000;
    Object.assign(result, {
      seconds,
      hostKiB: last.hostKiB,
      kib: last.kib,
      stableHelpers,
      cpuPercent: ((last.cpu - first.cpu) * 100) / seconds,
      hostCpuPercent: ((last.hostCpu - first.hostCpu) * 100) / seconds,
    });
  }
  console.log(JSON.stringify(result));
}
try {
  for (const [suffix, count, prefix] of [
    ['', 10000, 'entry'],
    ['-other', 10000, 'other'],
    ['-large', 110000, 'large'],
  ]) {
    if ((idle || activity) && suffix) continue;
    mkdirSync(dir + suffix);
    for (let i = 0; i < count; i++)
      writeFileSync(
        join(dir + suffix, prefix + '-' + String(i).padStart(6, '0') + '.txt'),
        'fixture\n',
        { flag: 'wx' },
      );
  }
  if (activity) await launch('activity');
  else if (idle) await launch('idle');
  else {
    const generator = join(scratch, 'fixture');
    execFileSync('clang', [
      '-fobjc-arc',
      join(root, 'scripts/viewer-fixture.m'),
      '-framework',
      'Foundation',
      '-framework',
      'ImageIO',
      '-framework',
      'CoreGraphics',
      '-o',
      generator,
    ]);
    mkdirSync(dir + '-images');
    const file = join(dir + '-images', '0.jpg');
    execFileSync(generator, ['1920', '1080', 'jpg', file]);
    for (let i = 1; i < 35; i++) copyFileSync(file, join(dir + '-images', i + '.jpg'));
    for (let i = 0; i < (quick ? 1 : 36); i++) await launch('launch');
    await launch('audit');
  }
} finally {
  rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
}

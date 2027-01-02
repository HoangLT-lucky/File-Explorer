// Run the renderer's pure models on the pinned Node runtime without a dev server.
import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';

if (!global.gc) throw Error('Use pnpm activity:bench to enable explicit garbage collection.');
const loader = registerHooks({
  resolve(id, context, next) {
    return next(id.startsWith('./') || id.startsWith('../') ? id + '.ts' : id, context);
  },
});
const { topProcesses, topHostShares } = await import('../apps/desktop/src/system/monitor-model');
const { topApplications } = await import('../apps/desktop/src/system/overview-model');
const { processRows, defaultSort, emptyFilters } =
  await import('../apps/desktop/src/system/process-columns');
loader.deregister();

const processes = Array.from({ length: 2048 }, (_, i) => ({
  pid: i + 2,
  name: 'Worker ' + i,
  appKey: String(i % 512),
  appName: 'Application ' + (i % 512),
  cpuPercent: i % 29 ? ((i * 104729) % 12345) / 10 : null,
  residentBytes: i % 31 ? String(i * 104729) : null,
  readBytesPerSecond: String(i * 7919),
  writeBytesPerSecond: i % 13 ? String(i * 97) : null,
  monitorOnlyReason: 'protectionUnknown',
}));
const sample = { processes, supported: true, complete: true, unavailable: 0 };
const iterations = 100;
for (const [name, run] of [
  ['processCPU', () => topProcesses(sample, 'cpuPercent')],
  ['hostShare', () => topHostShares(sample, 8)],
  ['appCPU', () => topApplications(sample, 'cpuPercent')],
  ['appRAM', () => topApplications(sample, 'residentBytes')],
  ['table', () => processRows(processes, emptyFilters, defaultSort)],
]) {
  const first = run();
  const expected = first.map((row) => row.key ?? row.process?.pid ?? row.pid);
  assert.equal(expected.length, name === 'table' ? 2048 : name.startsWith('app') ? 3 : 5);
  for (let i = 0; i < 25; i++) run();
  global.gc();
  const heap = process.memoryUsage().heapUsed;
  const elapsed = [],
    cpu = [];
  let result;
  for (let trial = 0; trial < 7; trial++) {
    const started = process.cpuUsage();
    const start = performance.now();
    for (let i = 0; i < iterations; i++) result = run();
    elapsed.push((performance.now() - start) / iterations);
    const usage = process.cpuUsage(started);
    cpu.push((usage.user + usage.system) / 1000 / iterations);
  }
  global.gc();
  const retainedBytes = process.memoryUsage().heapUsed - heap;
  assert.deepEqual(result, first);
  const median = (numbers) => Number(numbers.sort((a, b) => a - b)[3].toFixed(4));
  console.log(
    JSON.stringify({
      name,
      iterations,
      trials: 7,
      ms: median(elapsed),
      cpuMs: median(cpu),
      retainedBytes,
      firstKeys: expected.slice(0, 5),
    }),
  );
}

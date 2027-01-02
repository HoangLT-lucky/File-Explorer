import { expect, it } from 'vitest';
import { memoryReading, memorySeries } from './memory-model';
import { appendHostSample, emptyHostHistory } from './monitor-model';

it('validates overlapping counters independently and never infers pressure or swap', () => {
  expect(
    memoryReading({
      memoryTotal: '100',
      memoryAvailable: '85',
      memorySystemCache: '80',
      memoryFree: '0',
      memoryFileBacked: '101',
      memoryPurgeable: '-1',
      memoryCompressed: '4.5',
      memoryWired: '9007199254740993',
      swapTotal: '0',
    }),
  ).toMatchObject({
    total: 100,
    memoryAvailable: 85,
    memorySystemCache: 80,
    memoryFree: 0,
    memoryFileBacked: null,
    memoryPurgeable: null,
    memoryCompressed: null,
    memoryWired: null,
    pressure: null,
    capacity: 0,
    swap: null,
  });
});

it('distinguishes zero, absent and inconsistent swap readings', () => {
  expect(memoryReading({ memoryTotal: '0', swapUsed: '0', swapTotal: '0' })).toMatchObject({
    total: null,
    swap: 0,
    capacity: 0,
  });
  expect(memoryReading({ swapUsed: '12' })).toMatchObject({ swap: 12, capacity: null });
  expect(memoryReading({ swapUsed: '12', swapTotal: '11' })).toMatchObject({
    swap: null,
    capacity: 11,
  });
});

it('retains 60 aligned memory readings and keeps explicit gaps separate from unavailable metrics', () => {
  let history = emptyHostHistory;
  for (let i = 0; i < 63; i++)
    history = appendHostSample(history, i, {
      memoryPressure: 'normal',
      memoryFileBacked: String(i),
      swapUsed: '0',
    });
  history = appendHostSample(history, 63);
  history = appendHostSample(history, 64, { memoryPressure: 'critical', memoryPurgeable: '0' });
  expect(history.memory).toHaveLength(60);
  expect(history.memory[0]?.at).toBe(5);
  expect(history.memory.at(-2)).toMatchObject({ gap: true, pressure: null });
  expect(history.memory.at(-1)).toMatchObject({
    gap: false,
    pressure: 'critical',
    memoryPurgeable: 0,
  });
  expect(memorySeries(history.memory, 'memoryFileBacked').slice(-3)).toEqual([
    { at: 62, value: 62 },
    { at: 63, value: null },
    { at: 64, value: null },
  ]);
  expect(
    memorySeries(history.memory, 'swap')
      .slice(-3)
      .map((p) => p.value),
  ).toEqual([0, null, null]);
});

import { beforeEach, expect, it, vi } from 'vitest';
import { probeCleanup } from './cleanup-probe';
import { smokeStage, storageCleanup } from '../gateway';

vi.mock('../gateway', () => ({ smokeStage: vi.fn(), storageCleanup: vi.fn() }));
type Page = Awaited<ReturnType<typeof storageCleanup>>;
const request = vi.mocked(storageCleanup);
const excerpt = 'Safe <script>test</script>';
const busy = {
  code: 'InvalidRequest',
  message: 'Heavy disk activity. Wait for disk traffic to settle and scan again.',
  retryable: false,
};
const scan = (deferred: string | null = null) =>
  ({
    groups: 1,
    scan: 'sample',
    activity: { deferred },
    items: [{ index: 4, keeper: 'k', selectable: true }],
  }) as Page;
const preview = { items: [{ excerpt }] } as Page;
const run = () => probeCleanup('1', new AbortController().signal);
const actions = () => request.mock.calls.map((call) => call[1].type);
beforeEach(() => {
  request.mockReset();
  vi.mocked(smokeStage).mockClear();
});

it('requires the expected plan when activity permits review', async () => {
  request.mockResolvedValueOnce(scan()).mockResolvedValueOnce({ ...preview, proposal: 'verified' });
  await run();
  expect(actions()).toEqual(['scan', 'plan']);
});

it('verifies a read-only preview when the scan is already deferred', async () => {
  request.mockResolvedValueOnce(scan(busy.message)).mockResolvedValueOnce(preview);
  await run();
  expect(actions()).toEqual(['scan', 'preview']);
});

it('observes a new host deferral without retrying the plan or requesting Trash', async () => {
  request.mockResolvedValueOnce(scan()).mockRejectedValueOnce(busy).mockResolvedValueOnce(preview);
  await run();
  expect(vi.mocked(smokeStage).mock.calls.map(([stage]) => stage)).toEqual([
    'Cleanup',
    'CleanupPlan',
    'CleanupDeferred',
    'CleanupPreview',
  ]);
  expect(actions()).toEqual(['scan', 'plan', 'preview']);
  expect(request.mock.calls[2]?.[1]).toEqual({ type: 'preview', scan: 'sample', index: 4 });
});

it.each([
  { ...busy, code: 'Forbidden' },
  { ...busy, message: 'File changed.' },
  { ...busy, retryable: true },
  new Error('IPC failed'),
])('propagates non-activity errors without a preview', async (error) => {
  request.mockResolvedValueOnce(scan()).mockRejectedValueOnce(error);
  await expect(run()).rejects.toBe(error);
  expect(actions()).toEqual(['scan', 'plan']);
});

it('fails on a missing plan or an unexpected proposal in a deferred preview', async () => {
  request.mockResolvedValueOnce(scan()).mockResolvedValueOnce(preview);
  await expect(run()).rejects.toThrow('Cleanup plan failed');
  request
    .mockResolvedValueOnce(scan())
    .mockRejectedValueOnce(busy)
    .mockResolvedValueOnce({ ...preview, proposal: 'unexpected' });
  await expect(run()).rejects.toThrow('Cleanup preview failed');
});

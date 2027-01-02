import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { systemInventory } from '../gateway';
import { useApplicationActivity } from './useApplicationActivity';
vi.mock('../gateway', () => ({ systemInventory: vi.fn() }));

it('samples sequentially only when requested and stops after pause or unmount', async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(systemInventory)
      .mockReset()
      .mockResolvedValue({
        kind: 'processes',
        data: {
          supported: true,
          complete: true,
          unavailable: 0,
          processes: [
            { pid: 1, monitorOnlyReason: 'critical', name: 'App', appKey: 'a', cpuPercent: 10 },
          ],
        },
      });
    const hook = renderHook(() => useApplicationActivity(false));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(systemInventory).not.toHaveBeenCalled();
    act(() => hook.result.current.select('a'));
    act(() => hook.result.current.refresh());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(systemInventory).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state.history.cpuPercent).toHaveLength(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(systemInventory).toHaveBeenCalledTimes(1);
    act(() => hook.result.current.toggle());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5001);
    });
    expect(systemInventory).toHaveBeenCalledTimes(3);
    act(() => hook.result.current.toggle());
    expect(hook.result.current.state.history.cpuPercent.at(-1)?.value).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(systemInventory).toHaveBeenCalledTimes(3);
    act(() => hook.result.current.toggle());
    hook.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(systemInventory).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});

import { act, render, screen } from '@testing-library/react';
import { it, vi, expect } from 'vitest';
import { Recommendations } from './Recommendations';
import { appendHostSample, emptyHostHistory } from './monitor-model';
import type { DiskView } from './useDiskMonitor';

it('withdraws stale evidence even while a refresh is blocked and clears the expiry timer on exit', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(10000);
    const history = [4000, 7000, 10000].reduce(
      (old, at) => appendHostSample(old, at, { cpuPercent: 98 }),
      emptyHostHistory,
    );
    const disk: DiskView = {
      key: '@processes',
      select: vi.fn(),
      devices: [],
      entries: [],
      source: { kind: 'processes' },
      points: undefined,
      inventory: undefined,
      rates: null,
      hasProcesses: false,
    };
    const review = vi.fn();
    const view = render(
      <Recommendations history={history} interval={3000} disk={disk} review={review} />,
    );
    expect(screen.getByText('View CPU usage')).toBeVisible();
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.queryByRole('region', { name: 'System recommendations' })).toBeNull();
    const refreshed = appendHostSample(history, 16000, { cpuPercent: 90 });
    view.rerender(
      <Recommendations history={refreshed} interval={3000} disk={disk} review={review} />,
    );
    expect(screen.getByText('View CPU usage')).toBeVisible();
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(review).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

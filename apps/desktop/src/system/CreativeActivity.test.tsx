import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { CreativeActivity } from './CreativeActivity';
import { defaultSort, emptyFilters, processRows } from './process-columns';
import { quitReviewKey, type Process } from './process-model';

const helper: Process = {
  pid: 123,
  name: 'Helper',
  instanceId: '123:1:0',
  owner: 'currentUser',
  appKey: 'aa',
  appName: 'Editor',
  monitorOnlyReason: 'protectionUnknown',
  creativeProfile: 'lightroom',
  writeBytesPerSecond: '1000',
  quitKey: 'f'.repeat(48),
};
it.each([
  ['lightroom', 'catalog update or export'],
  ['photoshop', 'scratch file or document save'],
  ['luminar', 'RAW processing or export'],
  ['captureOne', 'catalog or session update'],
  ['premiere', 'render or video export'],
  ['resolve', 'render or cache update'],
] as const)(
  'labels %s work as inferred and blocks conflicting controls',
  (creativeProfile, hint) => {
    const p = { ...helper, creativeProfile };
    render(<CreativeActivity processes={[p]} />);
    expect(screen.getByText('Inferred · Possible ' + hint)).toBeVisible();
    expect(screen.getByText('Observed writes · 1 KB/s')).toBeVisible();
    expect(quitReviewKey(p)).toBeUndefined();
    expect(processRows([p], { ...emptyFilters, reason: 'quitReview' }, defaultSort)).toEqual([]);
  },
);
it('keeps unknown and zero writes distinct and infers no job from CPU or identity alone', () => {
  const view = (rate: string | null) => (
    <CreativeActivity processes={[{ ...helper, writeBytesPerSecond: rate, cpuPercent: 420 }]} />
  );
  const mounted = render(view(null));
  expect(screen.getByText('Write rate unavailable')).toBeVisible();
  expect(screen.queryByText(/Inferred/)).toBeNull();
  mounted.rerender(view('0'));
  expect(screen.getByText('No writes measured in sample')).toBeVisible();
  expect(screen.queryByText(/Inferred/)).toBeNull();
  expect(screen.getByText(/Pending writes and unsaved work are unknown/)).toBeVisible();
});
it('allows a possible RAW read without inventing a write or export', () => {
  render(
    <CreativeActivity
      processes={[
        {
          ...helper,
          creativeProfile: 'luminar',
          readBytesPerSecond: '2500',
          writeBytesPerSecond: null,
        },
      ]}
    />,
  );
  expect(screen.getByText('Write rate unavailable')).toBeVisible();
  expect(screen.getByText('Inferred · Possible RAW processing')).toBeVisible();
  expect(screen.queryByText(/export/)).toBeNull();
});
it('sums only profiled helpers and never merges separate app keys or unlinked names', () => {
  const foreign: Process = { ...helper, owner: 'otherUser', monitorOnlyReason: 'otherUser' };
  const missing: Process = { ...helper, appKey: null, name: 'Lightroom' };
  const second = { ...helper, pid: 321, instanceId: '321:1:1' };
  const mounted = render(<CreativeActivity processes={[helper, foreign, second]} />);
  expect(screen.getByText('Observed writes · 2 KB/s · Partial sample')).toBeVisible();
  mounted.rerender(<CreativeActivity processes={[helper, { ...second, appKey: 'bb' }]} />);
  expect(screen.queryByRole('region')).toBeNull();
  expect(
    processRows([foreign, missing, helper], { ...emptyFilters, reason: 'creative' }, defaultSort),
  ).toEqual([helper]);
});

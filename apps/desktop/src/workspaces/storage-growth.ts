import type { UsageHistory } from '@explorer/contracts';

export type Scan = UsageHistory['scans'][number];
export type Series = NonNullable<UsageHistory['growth']>[number];
export type Period = 'Daily' | 'Weekly' | 'Monthly';

export function closings(scans: Scan[], ids: string[], period: Period) {
  const byId = new Map(scans.map((scan) => [scan.id, scan]));
  const periods = new Map<string | number, { scan: Scan; date: string }>();
  for (const id of ids) {
    const scan = byId.get(id);
    if (!scan?.finishedAt) return [];
    const date = new Date(scan.finishedAt * 1000).toISOString().slice(0, 10);
    // The Unix epoch started on Thursday, three days after Monday.
    const key =
      period === 'Weekly'
        ? Math.floor((scan.finishedAt / 86400 + 3) / 7)
        : period === 'Monthly'
          ? date.slice(0, 7)
          : date;
    periods.set(key, { scan, date });
  }
  return [...periods.values()];
}

function breakdown(scan: Scan) {
  const totals = new Map<string, bigint>();
  let sum = 0n;
  for (const { name, bytes } of scan.categories ?? []) {
    if (!/^\d+$/.test(bytes) || totals.has(name)) return;
    totals.set(name, BigInt(bytes));
    sum += BigInt(bytes);
  }
  if (scan.categories && String(sum) === scan.bytes) return totals;
}

export function contributors(from: Scan, to: Scan) {
  const a = breakdown(from),
    b = breakdown(to);
  if (!a || !b) return;
  return [...new Set([...a.keys(), ...b.keys()])]
    .map((name) => ({ name, delta: (b.get(name) ?? 0n) - (a.get(name) ?? 0n) }))
    .filter((item) => item.delta !== 0n)
    .sort((x, y) =>
      x.delta === y.delta ? x.name.localeCompare(y.name) : x.delta > y.delta ? -1 : 1,
    );
}

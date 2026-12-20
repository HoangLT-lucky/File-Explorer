export type ChartTone =
  'cpu' | 'memory' | 'disk' | 'write' | 'network' | 'networkSend' | 'gpu' | 'battery';
export type ChartPoint = { at: number; value: number | null };
export type ChartSeries = { label: string; tone: ChartTone; points: readonly ChartPoint[] };
const LIMIT = 60;
export const valid = (value: number | null): value is number =>
  value != null && Number.isFinite(value) && value >= 0;

export function seriesPoints(series: ChartSeries) {
  return series.points.slice(-LIMIT).filter((point) => Number.isFinite(point.at));
}

/** Plot only actual recorded points. Break lines on missing observations or interrupted sampling. */
export function chartRuns(points: readonly ChartPoint[], gapMs: number) {
  const runs: { at: number; value: number }[][] = [];
  let run: { at: number; value: number }[] = [];
  for (const point of points.slice(-LIMIT)) {
    if (!Number.isFinite(point.at) || !valid(point.value)) {
      if (run.length) runs.push(run);
      run = [];
      continue;
    }
    const previous = run.at(-1);
    if (previous && (point.at <= previous.at || point.at - previous.at > gapMs)) {
      runs.push(run);
      run = [];
    }
    run.push({ at: point.at, value: point.value });
  }
  if (run.length) runs.push(run);
  return runs;
}

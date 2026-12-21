export interface WeightedItem {
  id: number | null;
  name: string;
  bytes: number;
}
export interface Tile extends WeightedItem {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Balanced binary treemap. Every leaf keeps its share of the entire selected total. */
export function treemap(items: WeightedItem[], width = 600, height = 360): Tile[] {
  const positive = items.filter((item) => Number.isFinite(item.bytes) && item.bytes > 0);
  const output: Tile[] = [];
  function split(values: WeightedItem[], x: number, y: number, w: number, h: number) {
    if (!values.length) return;
    if (values.length === 1) {
      output.push({ ...values[0]!, x, y, width: w, height: h });
      return;
    }
    const total = values.reduce((sum, item) => sum + item.bytes, 0);
    let pivot = 1,
      first = values[0]!.bytes;
    while (pivot < values.length - 1 && first + values[pivot]!.bytes <= total / 2) {
      first += values[pivot]!.bytes;
      pivot++;
    }
    const fraction = first / total;
    if (w >= h) {
      split(values.slice(0, pivot), x, y, w * fraction, h);
      split(values.slice(pivot), x + w * fraction, y, w * (1 - fraction), h);
    } else {
      split(values.slice(0, pivot), x, y, w, h * fraction);
      split(values.slice(pivot), x, y + h * fraction, w, h * (1 - fraction));
    }
  }
  split(positive, 0, 0, width, height);
  return output;
}
export function chartItems(children: WeightedItem[], total: number, limit = 63): WeightedItem[] {
  const top = children
    .filter((child) => Number.isFinite(child.bytes) && child.bytes > 0)
    .slice(0, limit);
  const remainder = Math.max(0, total - top.reduce((sum, item) => sum + item.bytes, 0));
  return remainder > 0
    ? [...top, { id: null, name: 'Files here and other directories', bytes: remainder }]
    : top;
}

/** Both charts and the directory list use the same page-local color mapping. */
const storageColors = ['cpu', 'memory', 'write', 'disk', 'network', 'gpu', 'battery'];
export function storageColor(index: number) {
  return `var(--chart-${storageColors[Math.max(0, index) % storageColors.length]})`;
}
export function storageShare(bytes: number, total: number) {
  return Number.isFinite(bytes) &&
    Number.isFinite(total) &&
    total > 0 &&
    bytes >= 0 &&
    bytes <= total
    ? (bytes / total) * 100
    : null;
}

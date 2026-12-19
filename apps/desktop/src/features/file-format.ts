const byteFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

export function formatCount(count: string | number | null | undefined, noun: string) {
  const value = typeof count === 'number' ? count.toLocaleString() : (count ?? '—');
  return `${value} ${noun}${String(count) === '1' ? '' : 's'}`;
}

export function formatBytes(bytes: string | null | undefined): string {
  if (bytes == null) return '—';
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return 'Unknown';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
  const exponent = value ? Math.min(units.length - 1, Math.floor(Math.log10(value) / 3)) : 0;
  return `${byteFormatter.format(value / 1000 ** exponent)} ${units[exponent]}`;
}

/** Labels only. Keep original native units for navigation and IPC. */
export function displayPath(path: import('@explorer/contracts').BrowsePage['path']): string {
  return 'Windows' in path
    ? String.fromCharCode(...path.Windows)
    : new TextDecoder().decode(Uint8Array.from(path.Unix));
}

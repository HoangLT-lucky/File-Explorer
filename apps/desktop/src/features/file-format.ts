export function formatBytes(bytes: string | null | undefined): string {
  if (bytes == null) return '—';
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return 'Unknown';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
  const exponent = value ? Math.min(units.length - 1, Math.floor(Math.log10(value) / 3)) : 0;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value / 1000 ** exponent)} ${units[exponent]}`;
}

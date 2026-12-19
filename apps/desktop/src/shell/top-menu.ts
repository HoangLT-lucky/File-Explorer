export const topMenuOptions = [
  { value: 'always', label: 'Always visible' },
  { value: 'auto', label: 'Auto-hide' },
  { value: 'hidden', label: 'Hidden' },
] as const;
export type TopMenuMode = (typeof topMenuOptions)[number]['value'];
export const topMenuKey = 'explorer.top-menu.v1';
export function validTopMenuMode(value: unknown): value is TopMenuMode {
  return topMenuOptions.some((option) => option.value === value);
}

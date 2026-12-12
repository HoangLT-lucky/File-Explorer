export interface Selection {
  inverted?: boolean;
  anchor: number;
  focus: number;
  start: number;
  end: number;
  toggles: Set<number>;
}
export const isSelected = (s: Selection, i: number) =>
  ((i >= s.start && i <= s.end) !== s.toggles.has(i)) !== !!s.inverted;
export function nextSelection(old: Selection, i: number, shift = false, toggle = false): Selection {
  if (shift)
    return {
      ...old,
      inverted: false,
      focus: i,
      start: Math.min(old.anchor, i),
      end: Math.max(old.anchor, i),
      toggles: new Set(),
    };
  if (toggle) {
    const toggles = new Set(old.toggles);
    if (toggles.has(i)) toggles.delete(i);
    else toggles.add(i);
    return { ...old, anchor: i, focus: i, toggles };
  }
  return { anchor: i, focus: i, start: i, end: i, toggles: new Set() };
}

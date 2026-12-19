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

// Count a range and its exceptions without expanding a virtual directory.
export function selectionCount(s: Selection, total: number) {
  let count = Math.max(0, Math.min(s.end + 1, total) - Math.max(s.start, 0));
  for (const index of s.toggles) {
    if (index >= 0 && index < total) count += index >= s.start && index <= s.end ? -1 : 1;
  }
  return s.inverted ? total - count : count;
}

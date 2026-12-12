import type { FolderPreferences, Location } from '../features/explorer-model';
import type { Selection } from '../features/selection';
export type PaneState = {
  history: Location[];
  cursor: number;
  preferences?: FolderPreferences;
  selection?: Omit<Selection, 'toggles'> & { toggles: number[] };
  scroll: number;
};
export type TabState = {
  id: string;
  query: string;
  panes: [PaneState, PaneState];
  split: 'none' | 'horizontal' | 'vertical';
  synchronized: boolean;
};
export type Session = { version: 1; tabs: TabState[]; closed: TabState[] };
export const pane = (label = 'Home'): PaneState => ({
  history: [{ label, path: null }],
  cursor: 0,
  scroll: 0,
});
export const tab = (label = 'Home'): TabState => ({
  id: crypto.randomUUID(),
  query: '',
  panes: [pane(label), pane(label)],
  split: 'none',
  synchronized: false,
});
export function restoreSession(raw: string | null | undefined, labels: string[]): Session {
  try {
    if (!raw || raw.length > 8_000_000) throw Error();
    const s = JSON.parse(raw) as Session;
    if (
      s.version !== 1 ||
      !Array.isArray(s.tabs) ||
      s.tabs.length !== labels.length ||
      !Array.isArray(s.closed) ||
      s.closed.length > 20
    )
      throw Error();
    for (const t of [...s.tabs, ...s.closed]) {
      if (
        !t ||
        typeof t.id !== 'string' ||
        t.id.length > 100 ||
        typeof t.query !== 'string' ||
        t.query.length > 4096 ||
        !['none', 'horizontal', 'vertical'].includes(t.split) ||
        typeof t.synchronized !== 'boolean' ||
        !Array.isArray(t.panes) ||
        t.panes.length !== 2
      )
        throw Error();
      for (const p of t.panes) {
        if (
          !p ||
          !Array.isArray(p.history) ||
          !p.history.length ||
          p.history.length > 100 ||
          !Number.isInteger(p.cursor) ||
          p.cursor < 0 ||
          p.cursor >= p.history.length ||
          !Number.isFinite(p.scroll) ||
          p.scroll < 0
        )
          throw Error();
        for (const l of p.history) {
          if (!l || typeof l.label !== 'string' || l.label.length > 4096) throw Error();
          if (l.path !== null) {
            const units = 'Unix' in l.path ? l.path.Unix : l.path.Windows;
            if (
              !Array.isArray(units) ||
              units.length > 32768 ||
              !units.every(
                (n) => Number.isInteger(n) && n >= 0 && n <= ('Unix' in l.path! ? 255 : 65535),
              )
            )
              throw Error();
          }
        }
        const v = p.preferences;
        if (
          v &&
          (!['details', 'list', 'grid', 'compact', 'columns', 'gallery'].includes(v.view) ||
            !Array.isArray(v.columns) ||
            v.columns.length > 20 ||
            !v.columns.every((c) => typeof c === 'string') ||
            typeof v.sort !== 'string' ||
            typeof v.group !== 'string' ||
            !['descending', 'hidden', 'extensions', 'foldersFirst'].every(
              (k) => typeof v[k as keyof FolderPreferences] === 'boolean',
            ))
        )
          throw Error();
        const sel = p.selection;
        if (
          sel &&
          (!Array.isArray(sel.toggles) ||
            sel.toggles.length > 10000 ||
            ![sel.anchor, sel.focus, sel.start, sel.end, ...sel.toggles].every(
              (n) => Number.isSafeInteger(n) && n >= -1,
            ))
        )
          throw Error();
      }
    }
    if (new Set(s.tabs.map((t) => t.id)).size !== s.tabs.length) throw Error();
    return s;
  } catch {
    return { version: 1, tabs: labels.map(tab), closed: [] };
  }
}

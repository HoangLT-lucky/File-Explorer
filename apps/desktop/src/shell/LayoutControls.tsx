import { useEffect, useRef, useState } from 'react';
import { layoutPresets, validLayouts, type WorkspaceLayout } from './layouts';
export function LayoutControls({
  current,
  apply,
  workspace,
}: {
  current: WorkspaceLayout;
  apply: (layout: WorkspaceLayout) => void;
  workspace: string;
}) {
  const key = 'explorer.named-layouts.v1';
  const [saved, setSaved] = useState<Record<string, WorkspaceLayout>>(() => {
    try {
      const raw = localStorage.getItem(key) ?? 'null';
      if (raw.length > 64 * 1024) return {};
      const value: unknown = JSON.parse(raw);
      return validLayouts(value) ? value : {};
    } catch {
      return {};
    }
  });
  const persist = (next: Record<string, WorkspaceLayout>) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      return true;
    } catch {
      setMessage('Layout could not be saved. Device storage is unavailable or full.');
      return false;
    }
  };
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu.current?.open) {
        event.preventDefault();
        menu.current.open = false;
        menu.current.querySelector('summary')?.focus();
      }
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && menu.current && !menu.current.contains(event.target))
        menu.current.open = false;
    };
    document.addEventListener('keydown', close, true);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', close, true);
      document.removeEventListener('pointerdown', outside);
    };
  }, []);
  return (
    <details className="layout-controls" ref={menu}>
      <summary>Layouts</summary>
      <div className="layout-menu" aria-label="Workspace layouts">
        <strong>{workspace} layout</strong>
        <p>
          Panel sizes, visibility and dual-pane preference. Saved on this device. Dual panes apply
          to Explorer.
        </p>
        <label>
          Layout preset
          <select
            aria-label="Layout preset"
            defaultValue=""
            onChange={(e) => {
              const preset = layoutPresets[e.target.value];
              if (preset) {
                apply(preset);
                setMessage(`Applied ${e.target.value}.`);
              }
              e.target.value = '';
            }}
          >
            <option value="" disabled>
              Choose a preset
            </option>
            {Object.keys(layoutPresets).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const key = name.trim();
            if (!key || ['__proto__', 'constructor', 'prototype'].includes(key)) {
              setMessage('Enter a valid layout name.');
              return;
            }
            if (Object.hasOwn(saved, key)) {
              setMessage(
                'That name is already saved. Choose another name or remove the old layout.',
              );
              return;
            }
            if (Object.keys(saved).length >= 20) {
              setMessage('20 layouts are saved. Remove one before adding another.');
              return;
            }
            if (!persist({ ...saved, [key]: { ...current } })) return;
            setName('');
            setMessage(`Added ${key}.`);
          }}
        >
          <label>
            Layout name
            <input
              aria-label="Layout name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button type="submit">Save current layout</button>
        </form>
        <ul>
          {Object.entries(saved).map(([n, layout]) => (
            <li key={n}>
              <button
                type="button"
                onClick={() => {
                  apply(layout);
                  setMessage(`Applied ${n}.`);
                }}
              >
                {n}
              </button>
              <button
                type="button"
                aria-label={`Remove layout ${n}`}
                onClick={() => {
                  if (
                    !persist(Object.fromEntries(Object.entries(saved).filter(([key]) => key !== n)))
                  )
                    return;
                  setMessage(`Removed ${n}.`);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => {
            apply(layoutPresets['General browsing']!);
            setMessage('Restored default layout.');
          }}
        >
          Restore default layout
        </button>
        <div role="status">{message}</div>
      </div>
    </details>
  );
}

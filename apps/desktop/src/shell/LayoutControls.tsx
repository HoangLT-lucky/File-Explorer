import { Icon } from '@explorer/ui';
import { addLayout, layoutNames, loadLayout, removeLayout } from './layout-store';
import { useEffect, useId, useRef, useState } from 'react';
import { useAnchoredPopover } from './use-anchored-popover';
import { layoutPresets, type WorkspaceLayout } from './layouts';
export function LayoutControls({
  current,
  apply,
  workspace,
}: {
  current: WorkspaceLayout;
  apply: (layout: WorkspaceLayout) => void;
  workspace: string;
}) {
  const [saved, setSaved] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const channel = useRef<BroadcastChannel | null>(null);
  const refresh = () => {
    void layoutNames()
      .then(setSaved)
      .catch(() => setMessage('Saved layouts are unavailable.'));
  };
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bus = new BroadcastChannel('explorer.layouts.changed');
    channel.current = bus;
    bus.onmessage = refresh;
    return () => {
      channel.current = null;
      bus.close();
    };
  }, []);
  const change = async (key: string, layout?: WorkspaceLayout) => {
    setPending(true);
    try {
      if (layout) {
        const error = await addLayout(key, layout);
        if (error) {
          setMessage(error);
          return;
        }
        setName('');
        setMessage(`Added ${key}.`);
      } else {
        await removeLayout(key);
        setMessage(`Removed ${key}.`);
      }
      channel.current?.postMessage('changed');
    } catch {
      setMessage(
        layout
          ? 'Layout could not be saved. Device storage is unavailable or full.'
          : 'Layout could not be removed.',
      );
    } finally {
      refresh();
      setPending(false);
    }
  };
  const menuId = useId();
  const { trigger, popup, position } = useAnchoredPopover();
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="layout-controls">
      <button type="button" ref={trigger} popoverTarget={menuId} aria-expanded={expanded}>
        Layouts
        <Icon name="down" />
      </button>
      <div
        id={menuId}
        ref={popup}
        popover="auto"
        className="desktop-popover layout-menu"
        aria-label="Workspace layouts"
        onToggle={(event) => {
          const open = event.currentTarget.matches(':popover-open');
          setExpanded(open);
          if (open) {
            position();
            refresh();
          }
        }}
      >
        <strong>{workspace} layout</strong>
        <p>Tabs, pane locations, view settings and panel arrangement. Saved on this device.</p>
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
            void change(key, current);
          }}
        >
          <label>
            Layout name
            <input
              aria-label="Layout name"
              disabled={pending}
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button disabled={pending} type="submit">
            Save current layout
          </button>
        </form>
        <ul>
          {saved.map((n) => (
            <li key={n}>
              <button
                disabled={pending}
                type="button"
                onClick={() => {
                  setPending(true);
                  void loadLayout(n)
                    .then((layout) => {
                      apply(layout);
                      setMessage(`Applied ${n}.`);
                    })
                    .catch(() => setMessage('Layout could not be restored.'))
                    .finally(() => setPending(false));
                }}
              >
                {n}
              </button>
              <button
                disabled={pending}
                type="button"
                aria-label={`Remove layout ${n}`}
                onClick={() => void change(n)}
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
    </div>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@explorer/ui';
import { WorkspaceLinks } from './WorkspaceLinks';
import type { TopMenuMode } from './top-menu';

// A disclosure rather than a menubar: workspace navigation consists of ordinary
// buttons and follows normal Tab order. The floating list never reserves space.
export function TopWorkspaceMenu({
  mode,
  current,
  openWorkspace,
}: {
  mode: Exclude<TopMenuMode, 'always'>;
  current: string;
  openWorkspace: (name: string) => void;
}) {
  const [open, setOpen] = useState<'hover' | 'explicit' | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        document.querySelector('dialog[open], [role="menu"]')
      )
        return;
      const inside = root.current?.contains(document.activeElement);
      event.preventDefault();
      setOpen(null);
      if (inside) trigger.current?.focus();
    };
    const blur = () => setOpen(null);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('blur', blur);
    };
  }, [open]);
  return (
    <div
      ref={root}
      className="top-workspace-menu"
      onPointerEnter={(event) => {
        if (mode === 'auto' && event.pointerType === 'mouse') setOpen((old) => old ?? 'hover');
      }}
      onPointerLeave={() => {
        // Keyboard focus and explicitly opened disclosures remain operable.
        setOpen((old) =>
          old === 'hover' && !root.current?.contains(document.activeElement) ? null : old,
        );
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(null);
      }}
    >
      <button
        ref={trigger}
        className="top-workspace-trigger"
        aria-label="Workspace menu"
        title={mode === 'auto' ? 'Workspace menu · hover or click' : 'Workspace menu'}
        aria-expanded={!!open}
        aria-controls={open ? popoverId : undefined}
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen((old) => (old === 'explicit' ? null : 'explicit'));
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen('explicit');
            // Focus the first item after React commits the disclosure.
            requestAnimationFrame(() =>
              root.current?.querySelector<HTMLButtonElement>('nav button')?.focus(),
            );
          }
        }}
      >
        <Icon name="grid" />
        <Icon name="down" />
      </button>
      {open && (
        <div id={popoverId} className="top-workspace-popover">
          <WorkspaceLinks
            current={current}
            open={(name) => {
              trigger.current?.focus();
              setOpen(null);
              openWorkspace(name);
            }}
          />
        </div>
      )}
    </div>
  );
}

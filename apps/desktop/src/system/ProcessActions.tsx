import { activityShortcut } from '../shell/activity-keys';
import { useEffect, useState, type ComponentProps } from 'react';
import { Button, Icon, Menu } from '@explorer/ui';
import { systemInventory } from '../gateway';
import { useGracefulQuit } from './useGracefulQuit';
import { controlReason, quitReviewKey, type Process } from './process-model';

type Action = ComponentProps<typeof Menu>['items'][number];
export type ProcessMenu = {
  target: Process;
  anchor?: HTMLElement;
  position?: { x: number; y: number };
};

type Props = {
  selected: Process | undefined;
  menu: ProcessMenu | undefined;
  setMenu: (menu?: ProcessMenu) => void;
  onInspect: (p: Process) => void;
  sampling: boolean;
  onSample: () => void;
};

export function ProcessActions({ selected, menu, setMenu, onInspect, sampling, onSample }: Props) {
  const quit = useGracefulQuit();
  const [message, setMessage] = useState('');
  const [revealing, setRevealing] = useState(false);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    if (!menu) return;
    const dismiss = () => {
      if (document.hidden) setMenu();
    };
    document.addEventListener('visibilitychange', dismiss);
    return () => document.removeEventListener('visibilitychange', dismiss);
  }, [menu, setMenu]);

  const copy = async (pid: number) => {
    try {
      await navigator.clipboard.writeText(String(pid));
      setMessage('Copied PID ' + pid + '.');
    } catch {
      setMessage('Could not copy the PID. Check clipboard access.');
    }
  };
  const reveal = async (key: string) => {
    setRevealing(true);
    try {
      const result = await systemInventory('revealApplication', key);
      if (result.kind !== 'revealApplication' || !result.data) throw Error();
      setMessage('Sent reveal request to Finder.');
    } catch {
      setMessage('Could not reveal the application. Refresh the sample and try again.');
    } finally {
      setRevealing(false);
    }
  };
  const sample: Action = {
    id: 'sample',
    label: 'Sample now',
    icon: 'activity',
    disabledReason: sampling ? 'Sampling in progress' : undefined,
    run: onSample,
  };
  const copyPid = (p: Process): Action => ({
    id: 'copy',
    label: 'Copy PID',
    icon: 'copy',
    disabledReason:
      typeof navigator.clipboard?.writeText === 'function' ? undefined : 'Clipboard unavailable',
    run: () => void copy(p.pid),
  });
  function actions(p: Process): Action[] {
    const key = p.appKey;
    const review = quitReviewKey(p);
    const locked = (label: string, id: string): Action => ({
      id,
      label,
      icon: 'lock',
      separatorBefore: id === 'quit',
      disabledReason: review
        ? id === 'forceQuit'
          ? 'Requires a stalled normal quit and verified inactivity'
          : 'Check for a save prompt before starting another review'
        : controlReason(p) || 'Process controls disabled',
      run: () => {},
    });
    return [
      { id: 'inspect', label: 'Inspect', icon: 'inspect', run: () => onInspect(p) },
      {
        id: 'reveal',
        label: 'Reveal application',
        icon: 'folder',
        disabledReason: !key
          ? 'No matched application'
          : revealing
            ? 'Reveal in progress'
            : undefined,
        run: () => {
          if (key) void reveal(key);
        },
      },
      copyPid(p),
      sample,
      review
        ? {
            id: 'quit',
            label: 'Quit…',
            icon: 'close',
            separatorBefore: true,
            disabledReason: quit.notice?.pending ? 'A quit review is in progress' : undefined,
            run: () => void quit.request(p),
          }
        : locked('Quit', 'quit'),
      review && !quit.canReview(p)
        ? {
            id: 'restart',
            label: 'Restart…',
            icon: 'rotateRight',
            disabledReason: quit.notice?.pending ? 'A process review is in progress' : undefined,
            run: () => void quit.restart(p),
          }
        : locked('Restart', 'restart'),
      quit.canReview(p)
        ? {
            id: 'forceQuit',
            label: 'Force Quit…',
            icon: 'lock',
            run: () => void quit.reviewForce(p),
          }
        : locked('Force Quit', 'forceQuit'),
    ];
  }
  const button = (action: Action) => (
    <Button
      data-activity-refresh={action.id === 'sample' ? '' : undefined}
      aria-keyshortcuts={action.id === 'sample' ? activityShortcut('R') : undefined}
      disabled={!!action.disabledReason}
      title={action.disabledReason}
      onClick={action.run}
    >
      <Icon name={action.icon!} />
      {action.id === 'sample' ? action.label : (action.disabledReason ?? action.label)}
    </Button>
  );
  const open = (anchor: HTMLElement) => {
    if (!selected) return;
    anchor.focus({ preventScroll: true });
    setMenu({ target: selected, anchor });
  };
  return (
    <>
      <div role="group" className="process-actions" aria-label="Process actions">
        {selected && (
          <>
            <span>PID {selected.pid}</span>
            {button(copyPid(selected))}
          </>
        )}
        {button(sample)}
        {selected && (
          <Button
            aria-haspopup="menu"
            aria-expanded={!!menu?.anchor}
            onClick={(e) => (menu?.anchor ? setMenu() : open(e.currentTarget))}
            onKeyDown={(e) => {
              if (
                e.key === 'ArrowDown' &&
                !e.ctrlKey &&
                !e.metaKey &&
                !e.altKey &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                open(e.currentTarget);
              }
            }}
          >
            <Icon name="more" /> Actions
          </Button>
        )}
      </div>
      {message && <span role="status">{message}</span>}
      {quit.notice && (
        <div className="process-quit-notice">
          <span role="status">
            <strong>{quit.notice.target}</strong> · {quit.notice.text}
          </span>
          {!quit.notice.pending && (
            <Button aria-label="Dismiss quit result" onClick={quit.dismiss}>
              <Icon name="close" />
            </Button>
          )}
        </div>
      )}
      {menu && (
        <Menu
          label={`Actions for ${menu.target.name}, PID ${menu.target.pid}`}
          heading={`PID ${menu.target.pid} · ${menu.target.name}`}
          anchor={menu.anchor}
          position={menu.position}
          close={() => setMenu()}
          items={actions(menu.target)}
        />
      )}
    </>
  );
}

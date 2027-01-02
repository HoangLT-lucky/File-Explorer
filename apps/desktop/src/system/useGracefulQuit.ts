import { useEffect, useRef, useState } from 'react';
import type { SystemInventoryView } from '@explorer/contracts';
import { systemInventory } from '../gateway';
import { quitReviewKey, type Process } from './process-model';

type Outcome = Extract<SystemInventoryView, { kind: 'requestGracefulQuit' }>['data'];
const results: Record<Extract<Outcome, string>, string> = {
  blocked: 'The app or its protection status could not be verified. No request was sent.',
  cancelled: 'The quit review closed without approval. No request was sent.',
  expired: 'Approval expired. No request was sent.',
  changed: 'The process changed or its sample expired. Sample again before reviewing.',
  refused: 'The system declined the normal quit request.',
  exited: 'Exit verified. Use Sample now to refresh the list.',
  stillRunning:
    'Still running after 5 seconds. Check the app for a save prompt. No further action will be taken.',
  unverified: 'Quit requested. Exit could not be verified. Check the app before trying again.',
  unsupported: 'Normal quit is unavailable on this platform.',
};
type RestartOutcome = Extract<SystemInventoryView, { kind: 'requestRestart' }>['data'];
const restartResults: Record<RestartOutcome, string> = {
  blocked: 'Restart blocked. Check that only one verified copy is running. No quit was requested.',
  cancelled: 'Restart cancelled. No quit was requested.',
  changed: 'The app or installation changed. Sample again before reviewing a restart.',
  expired: 'Restart approval expired. No quit was requested.',
  refused: 'The system declined the normal quit request. No reopen was requested.',
  stillRunning: 'Still running after 5 seconds. Check for a save prompt. Restart stopped.',
  exitUnverified: 'Exit could not be verified. No reopen was requested. Check the app.',
  reopenBlocked:
    'Exit verified. Reopening was blocked. Check the installed app before opening it manually.',
  reopenFailed: 'Exit verified. macOS could not reopen the app.',
  launchUnverified:
    'Reopen requested. A new instance could not be verified. Check the app before trying again.',
  restarted: 'Restart verified. Use Sample now to find the new process.',
  unsupported: 'Restart is unavailable on this platform.',
};
type ForceOutcome = Extract<SystemInventoryView, { kind: 'reviewForceQuit' }>['data'];
const forceResults: Record<ForceOutcome, string> = {
  blocked: 'Force quit blocked by process protection. No request was sent.',
  cancelled: 'Force quit cancelled. No force request was sent.',
  expired: 'Force review expired or already used. Start with a new normal quit.',
  changed: 'The app changed or could not be verified. Force quit blocked.',
  activity: 'Activity resumed or writes could not be verified. Force quit blocked.',
  refused: 'The system declined force quit.',
  exited: 'Exit verified after force quit. Refresh the process list.',
  stillRunning: 'Still running after the force request. No further action will be taken.',
  unverified: 'Force quit requested. Exit could not be verified. Check the app.',
  unsupported: 'Force quit is unavailable on this platform.',
};
type Offer = { key: string; token: string; expires: number; pid: number; instance: string };
type Notice = { target: string; text: string; pending: boolean; offer?: Offer };

function expiredNotice(target: string): Notice {
  return { target, pending: false, text: forceResults.expired };
}

export function useGracefulQuit() {
  const [notice, setNotice] = useState<Notice>();
  const offer = notice?.offer;
  // A late normal-quit response must not restore an offer after the window was hidden.
  const hiddenCount = useRef(0);
  useEffect(() => {
    const hide = () => {
      if (!document.hidden) return;
      hiddenCount.current++;
      setNotice((previous) => (previous?.offer ? expiredNotice(previous.target) : previous));
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  useEffect(() => {
    if (!offer) return;
    const timer = setTimeout(
      () => {
        setNotice((previous) =>
          previous?.offer === offer ? expiredNotice(previous.target) : previous,
        );
      },
      Math.max(0, offer.expires - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [offer]);
  async function request(p: Process) {
    const key = quitReviewKey(p);
    if (!key || !p.instanceId || notice?.pending || document.hidden) return;
    const hiddenAtRequest = hiddenCount.current;
    const target = p.name + ' · PID ' + p.pid;
    setNotice({
      target,
      pending: true,
      text: 'Checking the app and waiting for native confirmation or exit…',
    });
    try {
      const result = await systemInventory('requestGracefulQuit', key);
      if (result.kind !== 'requestGracefulQuit') throw Error();
      if (typeof result.data === 'object') {
        if (document.hidden || hiddenCount.current !== hiddenAtRequest) {
          setNotice(expiredNotice(target));
          return;
        }
        const token = result.data.reviewAvailable.forceKey;
        if (!/^[a-f0-9]{64}$/i.test(token)) throw Error();
        setNotice({
          target,
          pending: false,
          text: 'No exit or new writes observed. Check the app for a save prompt. A separate Force Quit review is available for up to 30 seconds.',
          offer: {
            key,
            token,
            pid: p.pid,
            instance: p.instanceId,
            expires: performance.now() + 30000,
          },
        });
      } else setNotice({ target, pending: false, text: results[result.data] });
    } catch {
      setNotice({
        target,
        pending: false,
        text: 'Quit status unavailable. Check the app before trying again.',
      });
    }
  }
  async function restart(p: Process) {
    const key = quitReviewKey(p);
    if (!key || notice?.pending || canReview(p)) return;
    const target = p.name + ' · PID ' + p.pid;
    setNotice({
      target,
      pending: true,
      text: 'Checking the installation and waiting for native restart approval…',
    });
    try {
      const result = await systemInventory('requestRestart', key);
      if (result.kind !== 'requestRestart') throw Error();
      setNotice({ target, pending: false, text: restartResults[result.data] });
    } catch {
      setNotice({
        target,
        pending: false,
        text: 'Restart status unavailable. Check the app before trying again.',
      });
    }
  }
  function canReview(p: Process) {
    return (
      !!offer &&
      offer.pid === p.pid &&
      offer.instance === p.instanceId &&
      offer.key === quitReviewKey(p)
    );
  }
  async function reviewForce(p: Process) {
    if (!notice || !offer || !canReview(p)) return;
    const target = notice.target;
    if (document.hidden || performance.now() >= offer.expires) {
      setNotice(expiredNotice(target));
      return;
    }
    setNotice({
      target,
      pending: true,
      text: 'Rechecking activity and waiting for separate native confirmation…',
    });
    try {
      const result = await systemInventory('reviewForceQuit', offer.key, offer.token);
      if (result.kind !== 'reviewForceQuit') throw Error();
      setNotice({ target, pending: false, text: forceResults[result.data] });
    } catch {
      setNotice({
        target,
        pending: false,
        text: 'Force quit status unavailable. Check the app before trying again.',
      });
    }
  }
  return { notice, request, restart, canReview, reviewForce, dismiss: () => setNotice(undefined) };
}

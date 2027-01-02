import { useEffect, useRef, useState } from 'react';
import { activityFailure } from '../shell/activity-issue';
import { systemInventory } from '../gateway';
import { emptyActivity, gapActivity, recordActivity, selectApp } from './application-model';

export function useApplicationActivity(blocked: boolean) {
  const [state, setState] = useState(emptyActivity);
  const [live, setLive] = useState(false);
  const [sampling, setSampling] = useState(false);
  const [error, setError] = useState('');
  const [request, setRequest] = useState(0);
  const consumed = useRef(0);
  useEffect(() => {
    if (blocked || (!live && request === consumed.current)) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let inFlight = false;
    let interrupted = false;
    const tick = async () => {
      if (document.hidden || inFlight) return;
      inFlight = true;
      interrupted = false;
      consumed.current = request;
      setSampling(true);
      setError('');
      try {
        const result = await systemInventory('processes');
        if (alive && !interrupted && result.kind === 'processes') {
          setState((old) => recordActivity(old, Date.now(), result.data));
          if (!result.data.supported) setLive(false);
        }
      } catch (e) {
        if (alive && !interrupted) {
          setError(activityFailure(e, 'Application activity unavailable.'));
          setState((old) => gapActivity(old, Date.now()));
        }
      } finally {
        inFlight = false;
        if (alive) {
          setSampling(false);
          if (!document.hidden && (live || interrupted)) {
            timer = setTimeout(() => void tick(), interrupted ? 0 : 5000);
          }
        }
      }
    };
    const visibilityChanged = () => {
      clearTimeout(timer);
      if (document.hidden) {
        if (inFlight) interrupted = true;
        if (live || inFlight) setState((old) => gapActivity(old, Date.now()));
      } else if (!inFlight && (live || interrupted || request !== consumed.current)) {
        timer = setTimeout(() => void tick(), 0);
      }
    };
    document.addEventListener('visibilitychange', visibilityChanged);
    timer = setTimeout(() => void tick(), 0);
    return () => {
      document.removeEventListener('visibilitychange', visibilityChanged);
      alive = false;
      clearTimeout(timer);
    };
  }, [blocked, live, request]);
  return {
    state,
    live,
    sampling,
    error,
    select: (key: string) => setState((old) => selectApp(old, key)),
    refresh: () => setRequest((n) => n + 1),
    toggle: () => {
      if (live) setState((old) => gapActivity(old, Date.now()));
      setLive(!live);
    },
    reset: () => {
      consumed.current = request;
      setLive(false);
      setState(emptyActivity());
      setError('');
    },
  };
}

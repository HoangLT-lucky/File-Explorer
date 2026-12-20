import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@explorer/contracts';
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
    const tick = async () => {
      if (document.visibilityState === 'hidden') {
        if (alive) {
          if (live) setState((old) => gapActivity(old, Date.now()));
          timer = setTimeout(() => void tick(), 5000);
        }
        return;
      }
      consumed.current = request;
      setSampling(true);
      setError('');
      try {
        const result = await systemInventory('processes');
        if (alive && result.kind === 'processes') {
          setState((old) => recordActivity(old, Date.now(), result.data));
          if (!result.data.supported) setLive(false);
        }
      } catch (e) {
        if (alive) {
          setError(errorMessage(e));
          setState((old) => gapActivity(old, Date.now()));
        }
      } finally {
        if (alive) {
          setSampling(false);
          if (live) timer = setTimeout(() => void tick(), 5000);
        }
      }
    };
    timer = setTimeout(() => void tick(), 0);
    return () => {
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

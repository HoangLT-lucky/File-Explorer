import { useEffect } from 'react';
import type { ShellController } from '../shell/controller';
import { checkSchedule, read, snapshot, subscribe } from '../features/maintenance';

export function useMaintenance(controller: ShellController, ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    let stopped = false;
    let lastInput = Date.now();
    const input = () => {
      lastInput = Date.now();
    };
    const busy = () =>
      stopped ||
      controller
        .snapshot()
        .jobs.some((j) => !['Succeeded', 'Failed', 'Cancelled'].includes(j.state));
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      void checkSchedule(
        busy,
        () => lastInput,
        (message) => controller.notify(message),
      ).catch(() => {
        clearInterval(timer);
        controller.notify('Schedule paused. Check local storage and restart File Explorer.');
      });
    };
    const update = () => {
      clearInterval(timer);
      if (read(snapshot())) {
        timer = setInterval(tick, 60000);
        tick();
      }
    };
    const unsubscribe = subscribe(update);
    const events = ['keydown', 'pointerdown', 'wheel', 'pointermove'];
    for (const name of events) window.addEventListener(name, input, { passive: true });
    update();
    return () => {
      stopped = true;
      clearInterval(timer);
      unsubscribe();
      for (const name of events) window.removeEventListener(name, input);
    };
  }, [controller, ready]);
}

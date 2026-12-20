type Task = {
  prefetch: boolean;
  controller: AbortController;
  started: boolean;
  run: (prefetch: boolean, signal: AbortSignal) => Promise<void>;
};

const queue = new Set<Task>();
let active = 0;
let background = 0;
let idle: ReturnType<typeof setTimeout> | undefined;

function start(task: Task) {
  queue.delete(task);
  task.started = true;
  const prefetch = task.prefetch;
  active++;
  if (prefetch) background++;
  // A failed provider must release its admission slot without an unhandled rejection.
  void Promise.resolve()
    .then(() => {
      if (!task.controller.signal.aborted) return task.run(prefetch, task.controller.signal);
    })
    .catch(() => {})
    .finally(() => {
      active--;
      if (prefetch) background--;
      pump();
    });
}

function pump() {
  if (idle !== undefined) clearTimeout(idle);
  idle = undefined;
  for (const task of queue) {
    if (active >= 4) return;
    if (!task.prefetch) start(task);
  }
  if (active < 2 && !background && queue.size) {
    idle = setTimeout(() => {
      idle = undefined;
      const task = queue.values().next().value;
      if (task) start(task);
    }, 90);
  }
}

export function scheduleThumbnail(prefetch: boolean, run: Task['run']) {
  const task = { prefetch, run, controller: new AbortController(), started: false };
  // Visible demand is bounded by mounted tiles. Limit speculative demand across all views.
  if (!prefetch || queue.size < 96) queue.add(task);
  pump();
  return {
    prioritize(next: boolean) {
      task.prefetch = next;
      if (!next && !task.started && !task.controller.signal.aborted) {
        queue.add(task);
      }
      pump();
    },
    cancel() {
      queue.delete(task);
      task.controller.abort();
      pump();
    },
  };
}

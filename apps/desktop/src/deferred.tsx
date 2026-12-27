import { lazy, Suspense, type ComponentType } from 'react';

export function deferred<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Component = lazy(async () => ({ default: await load() }));
  return function DeferredWorkspace(props: P) {
    return (
      <Suspense
        fallback={
          <div className="workspace-loading" role="status">
            Loading workspace…
          </div>
        }
      >
        <Component {...props} />
      </Suspense>
    );
  };
}

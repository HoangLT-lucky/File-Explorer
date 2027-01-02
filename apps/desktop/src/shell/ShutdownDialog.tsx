import { useEffect, useRef } from 'react';
import { Button } from '@explorer/ui';
import type { ShellController } from './controller';
import './shutdown.css';

export function ShutdownDialog({ controller }: { controller: ShellController }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const review = controller.state.quitReview;
  const waiting = review?.waiting;
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  useEffect(() => {
    dialog.current?.querySelector<HTMLButtonElement>('[data-variant="primary"]')?.focus();
  }, [waiting]);
  useEffect(() => {
    if (!waiting) return;
    let disposed = false;
    const check = async () => {
      await controller.checkWait();
      if (!disposed) timer = setTimeout(check, 500);
    };
    let timer = setTimeout(check, 500);
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [controller, waiting]);
  return (
    <dialog
      className="shutdown-dialog"
      ref={dialog}
      aria-labelledby="shutdown-title"
      aria-describedby="shutdown-details"
      onCancel={(event) => {
        event.preventDefault();
        if (review) controller.continueWorking();
      }}
    >
      <h2 id="shutdown-title">
        {!review
          ? 'Closing File Explorer…'
          : waiting
            ? 'Waiting for tasks to finish…'
            : 'Tasks are still running'}
      </h2>
      <p id="shutdown-details" role="status">
        {!review
          ? 'Saving workspaces and waiting for tasks to stop safely.'
          : waiting
            ? 'Choose Continue working to resume a paused task or respond to a prompt.'
            : review.token
              ? 'Quitting affects all windows. Cancelling stops tasks at a safe point. Changes already made to files will remain.'
              : 'Wait for tasks to finish before closing this window. Other windows will stay open.'}
      </p>
      {review && (
        <div>
          {!waiting && (
            <Button onClick={() => controller.waitForTasks()}>Wait for tasks to finish</Button>
          )}
          {review.token && (
            <Button variant="danger" onClick={() => void controller.cancelAndQuit()}>
              Cancel tasks and quit safely
            </Button>
          )}
          <Button variant="primary" onClick={() => controller.continueWorking()}>
            Continue working
          </Button>
        </div>
      )}
    </dialog>
  );
}

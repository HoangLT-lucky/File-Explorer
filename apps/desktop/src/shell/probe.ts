import * as gateway from '../gateway';
import type { ShellController } from './controller';
export async function probeShell(controller: ShellController) {
  await gateway.simulateJob();
  const status = await gateway.taskStatus();
  const activeJobs = status.jobs.filter(
    (j) => !['Succeeded', 'Cancelled', 'Failed'].includes(j.state),
  ).length;
  let frames = 0;
  let maxFrameMs = 0;
  let previous = 0;
  let interactions = 0;
  await new Promise<void>((resolve) => {
    function frame(time: number) {
      if (previous) maxFrameMs = Math.max(maxFrameMs, time - previous);
      previous = time;
      frames++;
      if (frames % 15 === 0) {
        const button = document.querySelector<HTMLButtonElement>('[aria-label="New tab"]');
        const before = controller.state.workspace.tabs.length;
        button?.click();
        if (controller.state.workspace.tabs.length === before + 1) interactions++;
      }
      if (frames >= 120) resolve();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
  const workspace = controller.state.workspace;
  await gateway.saveShell(workspace);
  const restored = await gateway.restoreShell();
  await gateway.reportProbe({
    frames,
    maxFrameMs,
    interactions,
    activeJobs,
    restored:
      JSON.stringify(restored.tabs) === JSON.stringify(workspace.tabs) &&
      restored.activeTab === workspace.activeTab,
  });
}

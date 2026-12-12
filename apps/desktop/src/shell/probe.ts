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
  await controller.newWindow();
  for (let attempt = 0; attempt < 30 && !controller.state.windowTargets.length; attempt++) {
    controller.discoverWindows();
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const source = controller.state.session.tabs[0]!.id;
  const destination = controller.state.windowTargets[0];
  if (destination) await controller.moveToWindow(destination.id, 0);
  const transferred = !controller.state.session.tabs.some((tab) => tab.id === source);
  const workspace = {
    ...controller.state.workspace,
    sessionData: JSON.stringify(controller.state.session),
  };
  await gateway.saveShell(workspace);
  const restored = await gateway.restoreShell();
  await gateway.reportProbe({
    frames,
    maxFrameMs,
    interactions,
    activeJobs,
    restored:
      transferred &&
      JSON.stringify(restored.tabs) === JSON.stringify(workspace.tabs) &&
      restored.activeTab === workspace.activeTab &&
      restored.sessionData === workspace.sessionData,
  });
}

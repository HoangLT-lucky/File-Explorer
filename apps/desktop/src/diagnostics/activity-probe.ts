// Disposable native smoke profile only. Never log DOM text, identities or reports.
import { smokeStage } from '../gateway';
import type { ShellController } from '../shell/controller';

async function until<T>(read: () => T | undefined | null | false): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const value = read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw Error('Activity control did not become ready');
}

const control = (selector: string) =>
  until(() => document.querySelector<HTMLElement>('#content ' + selector));
const button = (text: string) =>
  until(() =>
    [...document.querySelectorAll<HTMLButtonElement>('#content button:enabled')].find(
      (item) => item.textContent?.trim() === text,
    ),
  );
async function tab(id: string) {
  const name = 'activity-tab-' + id;
  (await until(() => document.getElementById(name))).click();
  await until(
    () =>
      document.getElementById(name)?.getAttribute('aria-selected') === 'true' &&
      document.getElementById('content')?.getAttribute('aria-labelledby') === name,
  );
}

export async function probeActivity(controller: ShellController) {
  const windows = /Win/.test(navigator.platform);
  await smokeStage('ActivityOverview');
  await until(() => document.querySelector('.desktop-tabs'));
  controller.commands.execute('system-activity');
  await control('.monitor-status[data-state="live"]');
  await control(
    windows
      ? '.system-process-section .activity-state[data-kind="unavailable"]'
      : '.process-name-button',
  );
  (await button('Pause')).click();
  await control('.monitor-status[data-state="paused"]');

  await smokeStage('ActivityProcesses');
  await tab('processes');
  await control('.monitor-status[data-state="paused"]');
  if (windows) {
    await control('.activity-state[data-kind="unavailable"]');
  } else {
    const row = await control('.process-name-button');
    row.click();
    await control('.process-inspector:focus');
    (await control('button[aria-label="Close process details"]')).click();
    await control('.process-name-button:focus');
    (await button('Columns')).click();
    await control('.process-columns input[type="checkbox"]');
    (await button('Columns')).click();
  }

  await smokeStage('ActivityApplications');
  await tab('applications');
  if (windows) await control('.activity-state[data-kind="unavailable"]');
  else {
    (await control('.system-app-row')).click();
    await control('.system-inspector:focus');
    (await control('button[aria-label="Close application details"]')).click();
    await control('.system-app-row:focus');
    (await button('Check activity')).click();
    await until(() =>
      document
        .querySelector('#content .application-monitor-bar small')
        ?.textContent?.includes('Sampled '),
    );
  }

  await smokeStage('ActivityStartup');
  await tab('startup');
  await control('[data-activity-refresh]:enabled');
  await control(windows ? '.activity-state[data-kind="unavailable"]' : 'input[type="search"]');
  await button('Open system settings');

  await smokeStage('ActivityDiagnostics');
  await tab('diagnostics');
  (await button('Capture snapshot')).click();
  (await control('.diagnostic-export summary')).click();
  const preview = await control('.diagnostic-export[open] textarea[readonly]');
  if (
    !(preview instanceof HTMLTextAreaElement) ||
    JSON.parse(preview.value).version !== 1 ||
    /"(?:pid|name|appKey|fileKey|quitKey|instanceId)"\s*:/.test(preview.value)
  )
    throw Error('Invalid diagnostic preview');
  (await button('Clear snapshot')).click();
  await until(() => !document.querySelector('#content .diagnostic-report'));

  await smokeStage('ActivityHistory');
  await tab('history');
  await until(() =>
    document.querySelector('#content .audit-events')?.textContent?.includes('Capture diagnostics'),
  );
  (await button('Export matches')).click();
  const history = await control('.audit-export textarea[readonly]');
  if (!(history instanceof HTMLTextAreaElement) || !Array.isArray(JSON.parse(history.value)))
    throw Error('Invalid history preview');

  await smokeStage('ActivityTasks');
  await tab('tasks');
  await controller.poll();
  await control('.task-manager :is(.activity-list, .empty-state)');
  await control('button[aria-label="Refresh tasks"]:enabled');
  if (controller.state.taskPhase !== 'ready') throw Error('Task feed unavailable');
  await smokeStage('ActivityComplete');
}

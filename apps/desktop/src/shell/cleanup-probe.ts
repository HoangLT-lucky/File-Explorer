import { smokeStage, storageCleanup } from '../gateway';

// The scan and plan take separate live activity samples. Only the host's
// explicit activity deferrals can switch a plan probe to a read-only preview.
const activityDeferrals = new Set([
  'Build tools detected. Wait for the build to finish and scan again.',
  'Rendering or encoding tools detected. Wait for them to finish and scan again.',
  'An editing app is running. Save your work and close it before scanning again.',
  'Heavy disk activity. Wait for disk traffic to settle and scan again.',
  'Process or disk activity is unknown. Check access and scan again.',
]);

function deferredByHost(error: unknown) {
  return (
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'InvalidRequest' &&
    'retryable' in error &&
    error.retryable === false &&
    'message' in error &&
    typeof error.message === 'string' &&
    activityDeferrals.has(error.message)
  );
}

export async function probeCleanup(snapshot: string, signal: AbortSignal) {
  const read = (action: Parameters<typeof storageCleanup>[1]) =>
    storageCleanup(snapshot, action, signal, () => {});
  await smokeStage('Cleanup');
  const cleanup = await read({ type: 'scan', exclusions: [] });
  const copy = cleanup.items.find((item) => item.keeper && item.selectable);
  if (cleanup.groups !== 1 || !copy) throw new Error('Cleanup recommendations unavailable');
  if (!cleanup.activity) throw new Error('Missing cleanup activity');
  const scan = cleanup.scan;
  const expected = 'Safe <script>test</script>';
  if (!cleanup.activity.deferred) {
    await smokeStage('CleanupPlan');
    const plan = await read({ type: 'plan', scan, indices: [copy.index] }).catch(async (error) => {
      if (signal.aborted || !deferredByHost(error)) throw error;
      await smokeStage('CleanupDeferred');
      return null;
    });
    if (plan) {
      if (!plan.proposal || plan.items[0]?.excerpt !== expected)
        throw new Error('Cleanup plan failed');
      return;
    }
  }
  await smokeStage('CleanupPreview');
  const preview = await read({ type: 'preview', scan, index: copy.index });
  if (preview.proposal || preview.items[0]?.excerpt !== expected)
    throw new Error('Cleanup preview failed');
}

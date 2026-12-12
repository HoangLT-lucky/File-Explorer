import { useCallback } from 'react';
import { NativeDirectory } from '../workspaces/NativeDirectory';
import type { ShellController } from './controller';
import type { PaneState } from './session';
export function SessionDirectory({
  controller,
  tabId,
  paneIndex,
  ...props
}: React.ComponentProps<typeof NativeDirectory> & {
  controller: ShellController;
  tabId: string;
  paneIndex: 0 | 1;
}) {
  const save = useCallback(
    (state: PaneState) => controller.updatePane(tabId, paneIndex, state),
    [controller, tabId, paneIndex],
  );
  return <NativeDirectory {...props} onState={save} />;
}

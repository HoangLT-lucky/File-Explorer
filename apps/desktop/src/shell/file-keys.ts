import type { OperationShortcut } from '../features/FileOperations';
import type { ItemCommand } from '../workspaces/NativeActions';

export type FileCommand =
  OperationShortcut | ItemCommand | 'parent' | 'back' | 'forward' | 'refresh';
export function fileKey(event: KeyboardEvent, windows: boolean): FileCommand | undefined {
  if (
    event.repeat ||
    event.isComposing ||
    event.defaultPrevented ||
    (windows ? event.metaKey : event.ctrlKey)
  )
    return;
  const key = event.key.toLowerCase();
  const primary = windows ? event.ctrlKey : event.metaKey;
  if (primary && event.shiftKey && !event.altKey && key === 'n') return 'folder';
  if (event.shiftKey) return;
  if (event.altKey) {
    if (windows && !primary && key === 'enter') return 'describe';
    if (!windows && primary && key === ' ') return 'preview';
    return;
  }
  if (primary) {
    if (key === 'c') return 'copy';
    if (key === 'v') return 'paste';
    if (windows && key === 'x') return 'cut';
    if (key === 'r') return 'refresh';
    if (!windows) {
      if (key === 'i') return 'describe';
      if (key === 'o' || key === 'arrowdown') return 'open';
      if (key === 'arrowup') return 'parent';
      if (key === 'backspace') return 'trash';
      if (key === '[') return 'back';
      if (key === ']') return 'forward';
    }
    return;
  }
  if (key === (windows ? 'f2' : 'enter')) return 'rename';
  if (windows && key === 'delete') return 'trash';
  if (windows && key === 'enter') return 'open';
}

import { Menu } from '@explorer/ui';
import type { Command } from './commands';
export function CommandMenu({
  commands,
  close,
  position,
  anchor,
}: {
  commands: Command[];
  close: () => void;
  position?: { x: number; y: number } | undefined;
  anchor?: HTMLElement | null;
}) {
  return (
    <Menu label="Commands" items={commands} close={close} position={position} anchor={anchor} />
  );
}

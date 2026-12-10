import { Menu } from '@explorer/ui';
import type { Command } from './commands';
export function CommandMenu({
  commands,
  close,
  position,
}: {
  commands: Command[];
  close: () => void;
  position?: { x: number; y: number } | undefined;
}) {
  return <Menu label="Commands" items={commands} close={close} position={position} />;
}

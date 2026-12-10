export interface Command {
  id: string;
  label: string;
  shortcut?: string;
  run: () => void;
}
export class CommandRegistry {
  private commands = new Map<string, Command>();
  register(command: Command) {
    if (this.commands.has(command.id)) throw new Error('Duplicate command');
    this.commands.set(command.id, command);
  }
  execute(id: string) {
    this.commands.get(id)?.run();
  }
  list() {
    return [...this.commands.values()];
  }
  keydown(event: KeyboardEvent) {
    if (event.isComposing || event.repeat) return;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const primary = mac ? event.metaKey : event.ctrlKey;
    const key = `${primary ? 'Mod+' : ''}${event.altKey ? 'Alt+' : ''}${event.shiftKey ? 'Shift+' : ''}${event.key.toLowerCase()}`;
    const command = this.list().find((c) => c.shortcut === key);
    if (command) {
      event.preventDefault();
      command.run();
    }
  }
}

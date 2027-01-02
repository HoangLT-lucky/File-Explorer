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
    if (command.shortcut && this.list().some((other) => other.shortcut === command.shortcut))
      throw Error('Duplicate shortcut');
    this.commands.set(command.id, command);
  }
  execute(id: string) {
    this.commands.get(id)?.run();
  }
  list() {
    return [...this.commands.values()];
  }
  keydown(event: KeyboardEvent, available: (id: string) => boolean = () => true) {
    if (event.defaultPrevented || event.isComposing || event.repeat) return;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    // In particular, never consume VoiceOver Control+Option navigation as Alt+Arrow.
    if (mac ? event.ctrlKey : event.metaKey) return;
    if (
      event.altKey &&
      event.target instanceof HTMLElement &&
      event.target.closest('input,textarea,select,[contenteditable="true"]')
    )
      return;
    const primary = mac ? event.metaKey : event.ctrlKey;
    const key = `${primary ? 'Mod+' : ''}${event.altKey ? 'Alt+' : ''}${event.shiftKey ? 'Shift+' : ''}${event.key.toLowerCase()}`;
    const command = this.list().find((c) => c.shortcut === key);
    if (command) {
      const enabled = available(command.id);
      if (!enabled && event.altKey) return;
      event.preventDefault();
      if (enabled && !document.querySelector('dialog[open],[role="menu"]')) command.run();
    }
  }
}

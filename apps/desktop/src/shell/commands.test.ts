import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandRegistry } from './commands';

afterEach(() => vi.restoreAllMocks());

describe('shell shortcuts', () => {
  it('rejects duplicate bindings even with different command IDs', () => {
    const registry = new CommandRegistry();
    const command = {
      id: 'activity',
      label: 'System Activity',
      shortcut: 'Mod+Shift+a',
      run: vi.fn(),
    };
    registry.register(command);
    expect(() => registry.register({ ...command, id: 'another' })).toThrow('Duplicate shortcut');
  });

  it.each(['MacIntel', 'Win32'])(
    'respects platform, composition and modal boundaries on %s',
    (platform) => {
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
      const registry = new CommandRegistry();
      const run = vi.fn();
      registry.register({ id: 'refresh', label: 'Refresh', shortcut: 'Mod+r', run });
      registry.register({ id: 'back', label: 'Back', shortcut: 'Alt+arrowleft', run });
      const mod = platform === 'MacIntel' ? { metaKey: true } : { ctrlKey: true };
      const press = (init: KeyboardEventInit, enabled = true) => {
        const event = new KeyboardEvent('keydown', { key: 'r', cancelable: true, ...mod, ...init });
        registry.keydown(event, () => enabled);
        return event.defaultPrevented;
      };
      expect(press({ isComposing: true })).toBe(false);
      expect(press({ repeat: true })).toBe(false);
      expect(press({ metaKey: true, ctrlKey: true })).toBe(false);
      expect(press({ key: 'ArrowLeft', metaKey: false, ctrlKey: true, altKey: true })).toBe(false);
      expect(press({}, false)).toBe(true);
      const dialog = document.createElement('dialog');
      dialog.open = true;
      document.body.append(dialog);
      try {
        expect(press({})).toBe(true);
      } finally {
        dialog.remove();
      }
      const input = document.createElement('input');
      input.addEventListener('keydown', (event) => registry.keydown(event));
      const altLeft = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        altKey: true,
        cancelable: true,
      });
      expect(input.dispatchEvent(altLeft)).toBe(true);
      expect(run).not.toHaveBeenCalled();
      expect(press({})).toBe(true);
      expect(run).toHaveBeenCalledTimes(1);
    },
  );
});

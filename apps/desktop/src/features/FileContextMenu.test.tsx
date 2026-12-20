import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FileContextMenu } from './FileContextMenu';

it('routes only the chosen action and supports arrow-key traversal', () => {
  const close = vi.fn();
  const action = vi.fn();
  const { container } = render(
    <FileContextMenu
      point={{ x: 100, y: 100 }}
      actions={[
        { id: 'preview', label: 'Quick preview' },
        { id: 'copy', label: 'Copy selected' },
      ]}
      close={close}
      onAction={action}
    />,
  );
  // jsdom does not implement the native top layer. Expose the menu to test its controls.
  container.querySelector('[popover]')?.removeAttribute('popover');
  const first = screen.getByRole('menuitem', { name: 'Quick preview' });
  const second = screen.getByRole('menuitem', { name: 'Copy selected' });
  first.focus();
  fireEvent.keyDown(first, { key: 'ArrowDown' });
  expect(second).toHaveFocus();
  fireEvent.keyDown(second, { key: 'ArrowDown' });
  expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: 'End' });
  expect(second).toHaveFocus();
  Object.defineProperty(screen.getByRole('menu'), 'hidePopover', { value: vi.fn() });
  fireEvent.click(second);
  expect(close).toHaveBeenCalledOnce();
  expect(action).toHaveBeenCalledExactlyOnceWith('copy');
});

import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FileContextMenu, contextPosition } from './FileContextMenu';

it('routes only the chosen action and supports arrow-key traversal', () => {
  const close = vi.fn();
  const action = vi.fn();
  render(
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
  const first = screen.getByRole('menuitem', { name: 'Quick preview' });
  const second = screen.getByRole('menuitem', { name: 'Copy selected' });
  first.focus();
  fireEvent.keyDown(first, { key: 'ArrowDown' });
  expect(second).toHaveFocus();
  fireEvent.keyDown(second, { key: 'ArrowDown' });
  expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: 'End' });
  expect(second).toHaveFocus();
  fireEvent.click(second);
  expect(close).toHaveBeenCalledOnce();
  expect(action).toHaveBeenCalledExactlyOnceWith('copy');
});

it('fits the context menu at the bottom-right and top-left viewport edges', () => {
  expect(contextPosition({ x: 795, y: 490 }, 240, 200, 800, 500)).toEqual({ left: 552, top: 292 });
  expect(contextPosition({ x: 0, y: 0 }, 240, 200, 800, 500)).toEqual({ left: 8, top: 8 });
});
it('dismisses on Escape and outside pointer, not on the opening secondary click', () => {
  const close = vi.fn();
  const action = vi.fn();
  render(
    <FileContextMenu
      point={{ x: 20, y: 20 }}
      actions={[{ id: 'copy', label: 'Copy selected' }]}
      close={close}
      onAction={action}
    />,
  );
  fireEvent.contextMenu(screen.getByRole('menu'));
  expect(close).not.toHaveBeenCalled();
  fireEvent.pointerDown(screen.getByRole('menuitem'));
  expect(close).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole('menuitem'), { key: 'Escape' });
  expect(close).toHaveBeenCalledOnce();
  fireEvent.pointerDown(document.body);
  expect(close).toHaveBeenCalledTimes(2);
  expect(action).not.toHaveBeenCalled();
});

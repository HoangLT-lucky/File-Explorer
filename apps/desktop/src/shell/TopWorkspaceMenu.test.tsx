import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { TopWorkspaceMenu } from './TopWorkspaceMenu';
import { validTopMenuMode } from './top-menu';

it('validates stored modes and rejects malformed values', () => {
  expect(['always', 'auto', 'hidden'].every(validTopMenuMode)).toBe(true);
  expect([null, {}, 'hover', 0].some(validTopMenuMode)).toBe(false);
});

it('auto reveals without focusing or moving the workspace and leaves on pointer exit', () => {
  render(
    <>
      <button>Outside</button>
      <TopWorkspaceMenu mode="auto" current="Explorer" openWorkspace={vi.fn()} />
    </>,
  );
  const outside = screen.getByRole('button', { name: 'Outside' });
  outside.focus();
  const trigger = screen.getByRole('button', { name: 'Workspace menu' });
  const root = trigger.parentElement!;
  // jsdom does not currently implement PointerEvent in every environment.
  const enter = new Event('pointerover', { bubbles: true });
  Object.defineProperty(enter, 'pointerType', { value: 'mouse' });
  fireEvent(root, enter);
  expect(screen.getByRole('navigation', { name: 'Workspaces' })).toBeVisible();
  expect(outside).toHaveFocus();
  fireEvent.pointerOut(root, { relatedTarget: outside });
  expect(screen.queryByRole('navigation', { name: 'Workspaces' })).not.toBeInTheDocument();
});

it('hidden mode is click and keyboard recoverable and dismisses on outside or Escape', () => {
  const open = vi.fn();
  render(
    <>
      <button>Outside</button>
      <TopWorkspaceMenu mode="hidden" current="Explorer" openWorkspace={open} />
    </>,
  );
  const trigger = screen.getByRole('button', { name: 'Workspace menu' });
  fireEvent.pointerOver(trigger.parentElement!, { pointerType: 'mouse' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  trigger.focus();
  fireEvent.click(trigger);
  const nav = screen.getByRole('navigation', { name: 'Workspaces' });
  expect(within(nav).getByRole('button', { name: 'Explorer' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  within(nav).getByRole('button', { name: 'Settings' }).focus();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(trigger).toHaveFocus();
  expect(nav).not.toBeInTheDocument();
  fireEvent.click(trigger);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }));
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  expect(open).toHaveBeenCalledWith('Settings');
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

it('ArrowDown focuses the first workspace and leaving by keyboard closes the disclosure', async () => {
  render(
    <>
      <TopWorkspaceMenu mode="hidden" current="Explorer" openWorkspace={vi.fn()} />
      <button>Next control</button>
    </>,
  );
  const trigger = screen.getByRole('button', { name: 'Workspace menu' });
  trigger.focus();
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  const explorer = screen.getByRole('button', { name: 'Explorer' });
  await waitFor(() => expect(explorer).toHaveFocus());
  screen.getByRole('button', { name: 'Next control' }).focus();
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
});

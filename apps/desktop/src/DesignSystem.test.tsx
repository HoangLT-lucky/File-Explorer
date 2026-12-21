import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import {
  AppearanceControls,
  DropdownMenu,
  ErrorState,
  Notification,
  SearchField,
} from '@explorer/ui';
describe('design system', () => {
  it('recovers from corrupt preferences and applies density', () => {
    localStorage.setItem('explorer.appearance.v1', 'invalid');
    render(<AppearanceControls />);
    expect(screen.getByLabelText('Appearance')).toHaveValue('system');
    fireEvent.change(screen.getByLabelText('Density'), { target: { value: 'comfortable' } });
    expect(document.documentElement.dataset.density).toBe('comfortable');
    expect(JSON.parse(localStorage.getItem('explorer.appearance.v1')!).density).toBe('comfortable');
  });
  it('executes menu actions and skips disabled entries', () => {
    const run = vi.fn();
    render(
      <DropdownMenu
        label="Actions"
        items={[
          { id: 'one', label: 'First', run },
          { id: 'two', label: 'Disabled', disabled: true, run },
          { id: 'three', label: 'Last', run },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('menuitem', { name: 'First' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Last' })).toHaveFocus();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Last' }));
    expect(run).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
  it('exposes labels, error recovery and notification dismissal', () => {
    const retry = vi.fn();
    const dismiss = vi.fn();
    render(
      <>
        <SearchField label="Search files" />
        <ErrorState title="Disconnected" onRetry={retry}>
          Reconnect drive
        </ErrorState>
        <Notification onDismiss={dismiss}>Done</Notification>
      </>,
    );
    expect(screen.getByRole('searchbox', { name: 'Search files' })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('Disconnected');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(dismiss).toHaveBeenCalledOnce();
  });
});

it('synchronizes appearance controls across multiple mounted panels', () => {
  localStorage.setItem(
    'explorer.appearance.v1',
    JSON.stringify({ appearance: 'light', density: 'compact' }),
  );
  render(
    <>
      <AppearanceControls />
      <AppearanceControls />
    </>,
  );
  fireEvent.change(screen.getAllByLabelText('Appearance')[0]!, { target: { value: 'dark' } });
  expect(screen.getAllByLabelText('Appearance')[1]).toHaveValue('dark');
  expect(document.documentElement.dataset.appearance).toBe('dark');
});

it('closes an open dropdown when its trigger is clicked again or the page scrolls', () => {
  render(<DropdownMenu label="More" items={[{ id: 'one', label: 'Open', run: vi.fn() }]} />);
  const button = screen.getByRole('button', { name: 'More' });
  fireEvent.click(button);
  expect(screen.getByRole('menu')).toBeVisible();
  fireEvent.pointerDown(button);
  fireEvent.click(button);
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  fireEvent.click(button);
  fireEvent.scroll(window);
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
});

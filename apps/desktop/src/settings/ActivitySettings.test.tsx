import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ActivitySettings } from './ActivitySettings';
import {
  activityKey,
  parseActivityPreferences,
  taskNotificationsEnabled,
} from './activity-preferences';
import { systemInventory } from '../gateway';

vi.mock('../gateway', () => ({ systemInventory: vi.fn() }));
beforeEach(() => {
  vi.mocked(systemInventory).mockResolvedValue({ kind: 'activityRetention', data: 500 });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
  localStorage.removeItem(activityKey);
});
const preferences = { intervalMs: 5000, background: true, notifications: true };
it('rejects malformed and extended preferences as a unit without overwriting them on mount', async () => {
  const defaults = { intervalMs: 3000, background: false, notifications: false };
  for (const bad of [
    null,
    '{',
    JSON.stringify({ ...preferences, intervalMs: 0 }),
    JSON.stringify({ ...preferences, notifications: 1 }),
    JSON.stringify({ ...preferences, background: 'true' }),
    JSON.stringify({ ...preferences, skipConfirmation: true }),
  ]) {
    expect(parseActivityPreferences(bad)).toEqual(defaults);
  }
  localStorage.setItem(activityKey, '{');
  render(<ActivitySettings />);
  await screen.findByText('500 events');
  expect(localStorage.getItem(activityKey)).toBe('{');
  expect(taskNotificationsEnabled()).toBe(false);
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
});

it('reflects cross-window updates and rejects failed saves without enabling sampling', async () => {
  render(<ActivitySettings />);
  await screen.findByText('500 events');
  const checkbox = screen.getByLabelText('Sample host metrics in the background');
  localStorage.setItem(activityKey, JSON.stringify(preferences));
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: activityKey }));
  });
  expect(checkbox).toBeChecked();
  expect(taskNotificationsEnabled()).toBe(true);
  localStorage.removeItem(activityKey);
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('private');
  });
  fireEvent.click(checkbox);
  expect(checkbox).not.toBeChecked();
  expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
});

it('reloads a conflicting native limit without claiming a successful change', async () => {
  vi.mocked(systemInventory)
    .mockResolvedValueOnce({ kind: 'activityRetention', data: 100 })
    .mockRejectedValueOnce(Error('private'))
    .mockResolvedValueOnce({ kind: 'activityRetention', data: 250 });
  render(<ActivitySettings />);
  await screen.findByText('100 events');
  fireEvent.change(screen.getByLabelText('History retention'), { target: { value: '500' } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not verify');
  expect(screen.queryByText(/private/)).toBeNull();
  expect(systemInventory).toHaveBeenLastCalledWith('setActivityRetention', {
    expected: 100,
    limit: 500,
  });
  fireEvent.click(screen.getByText('Reload history limit'));
  await screen.findByText('250 events');
  expect(screen.getByLabelText('History retention')).toHaveValue('250');
});

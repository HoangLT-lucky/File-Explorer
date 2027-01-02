import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { StartupWorkspace } from './StartupWorkspace';
import { systemInventory } from '../gateway';
vi.mock('../gateway', () => ({ systemInventory: vi.fn() }));
it('bounds the read-only list and opens settings only on request', async () => {
  vi.mocked(systemInventory)
    .mockResolvedValueOnce({
      kind: 'startup',
      data: {
        supported: true,
        complete: false,
        entries: Array.from({ length: 90 }, (_, i) => ({
          name: `agent-${i}.plist`,
          scope: 'User agents',
        })),
      },
    })
    .mockResolvedValueOnce({ kind: 'openStartupSettings', data: false });
  render(<StartupWorkspace />);
  await screen.findByText('90 definitions', { exact: false });
  expect(screen.getAllByRole('row')).toHaveLength(41);
  expect(systemInventory).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText('agent-40.plist')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Open system settings' }));
  await screen.findByText(/Settings could not be opened/);
  expect(systemInventory).toHaveBeenLastCalledWith('openStartupSettings');
});
it('shows unavailable and failed refresh without claiming startup is empty', async () => {
  vi.mocked(systemInventory)
    .mockResolvedValueOnce({
      kind: 'startup',
      data: { supported: false, complete: false, entries: [] },
    })
    .mockRejectedValueOnce(Error('private'));
  render(<StartupWorkspace />);
  await screen.findByText(/inventory is unavailable/);
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('could not be read'));
  expect(screen.getByRole('alert')).not.toHaveTextContent('private');
});

it('does not infer denied access from partial discovery or expose private request errors', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({
      kind: 'startup',
      data: { supported: true, complete: false, entries: [] },
    })
    .mockRejectedValueOnce({ code: 'AuthenticationRequired', message: 'private' })
    .mockResolvedValueOnce({
      kind: 'startup',
      data: { supported: true, complete: true, entries: [] },
    });
  render(<StartupWorkspace />);
  await screen.findByText('No startup definitions could be listed.');
  expect(screen.queryByText(/denied/i)).toBeNull();
  fireEvent.click(screen.getByText('Refresh'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Authentication required.');
  expect(screen.queryByText(/private/)).toBeNull();
  fireEvent.click(screen.getByText('Refresh'));
  await screen.findByText('No definitions found in the inspected locations.');
});

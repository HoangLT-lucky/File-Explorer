import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ScheduledMaintenance } from './ScheduledMaintenance';
import { snapshot } from '../features/maintenance';
import { volumeKey, type MountedVolume } from '../features/volume-model';
vi.mock('../gateway', () => ({ isPrimaryWindow: () => true }));
const v: MountedVolume = {
  label: 'Main',
  mount: { Unix: [47] },
  mountIdentity: '2:3',
  kind: 'Internal',
  total: '1000',
  available: '90',
  used: '910',
  capacityError: false,
  filesystem: 'APFS',
};
afterEach(() => localStorage.clear());
it('requires an explicit volume, rejects equal quiet times and forgets the opt-in on disable', () => {
  render(<ScheduledMaintenance volumes={[v]} refresh={vi.fn()} />);
  const enable = screen.getByRole('button', { name: 'Enable schedule' });
  expect(enable).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Internal volume'), { target: { value: volumeKey(v) } });
  fireEvent.change(screen.getByLabelText('Until'), { target: { value: '22:00' } });
  expect(enable).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent('different start and end');
  expect(snapshot()).toBeNull();
  fireEvent.click(screen.getByLabelText('Quiet hours'));
  fireEvent.click(enable);
  expect(screen.getByLabelText('Repeat')).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
  expect(snapshot()).toBeNull();
});
it('requires reselection when the same mount returns with a different identity', () => {
  const { rerender } = render(<ScheduledMaintenance volumes={[v]} refresh={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Internal volume'), { target: { value: volumeKey(v) } });
  rerender(<ScheduledMaintenance volumes={[{ ...v, mountIdentity: '4:5' }]} refresh={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Enable schedule' })).toBeDisabled();
  expect(screen.getByText(/Selected volume unavailable/)).toBeVisible();
});

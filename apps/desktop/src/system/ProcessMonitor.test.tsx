import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProcessMonitor } from './ProcessMonitor';
import type { Process } from './process-model';

const worker: Process = {
  pid: 7,
  name: 'Worker',
  instanceId: '7:1',
  monitorOnlyReason: 'ownerUnknown',
  threadCount: 2,
};
const inventory = { supported: true, complete: true, unavailable: 0, processes: [worker] };
it('maintains columns across updates and never selects a reused PID', () => {
  const onSelect = vi.fn();
  const view = (processes: Process[]) => (
    <ProcessMonitor
      sampling={false}
      onSample={vi.fn()}
      focusDetails={vi.fn()}
      inventory={{ ...inventory, processes }}
      selected={worker}
      onSelect={onSelect}
    />
  );
  const mounted = render(view([worker]));
  const inspect = () => screen.getByRole('button', { name: 'Inspect Worker, PID 7' });
  expect(inspect()).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Threads' }));
  fireEvent.click(screen.getByRole('button', { name: 'Threads' }));
  mounted.rerender(view([{ ...worker, threadCount: 5 }]));
  expect(screen.getByRole('cell', { name: '5' })).toBeVisible();
  expect(inspect()).toHaveAttribute('aria-pressed', 'true');
  const replacement = { ...worker, instanceId: '7:2' };
  mounted.rerender(view([replacement]));
  expect(inspect()).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('columnheader', { name: 'Threads' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  fireEvent.click(inspect());
  expect(onSelect).toHaveBeenCalledWith(replacement);
  expect(screen.queryByRole('button', { name: /quit|kill|terminate/i })).toBeNull();
});
it('distinguishes an empty accessible sample from an unsupported provider', () => {
  const view = (supported: boolean) => (
    <ProcessMonitor
      sampling={false}
      onSample={vi.fn()}
      focusDetails={vi.fn()}
      inventory={{ ...inventory, supported, complete: false, processes: [] }}
      selected={undefined}
      onSelect={vi.fn()}
    />
  );
  const mounted = render(view(true));
  expect(screen.getByText('No accessible processes in this sample.')).toBeVisible();
  mounted.rerender(view(false));
  expect(screen.getByText('Process metrics are not available on this platform.')).toBeVisible();
  expect(screen.queryByRole('table')).toBeNull();
});

it('closes the menu on reuse, a changed application or an unverifiable refresh', () => {
  const view = (p: Process) => (
    <ProcessMonitor
      inventory={{ ...inventory, processes: [p] }}
      selected={p}
      onSelect={vi.fn()}
      onSample={vi.fn()}
      sampling={false}
      focusDetails={vi.fn()}
    />
  );
  const mounted = render(view(worker));
  const open = () => fireEvent.contextMenu(screen.getByRole('button', { name: /Inspect Worker/ }));
  open();
  mounted.rerender(view({ ...worker, monitorOnlyReason: 'critical' }));
  expect(screen.getByRole('menuitem', { name: 'Quit' })).toHaveAccessibleDescription(
    'Critical process',
  );
  mounted.rerender(view({ ...worker, instanceId: '7:2' }));
  expect(screen.queryByRole('menu')).toBeNull();
  open();
  mounted.rerender(view({ ...worker, instanceId: '7:2', appKey: 'aa' }));
  expect(screen.queryByRole('menu')).toBeNull();
  const unknown = { ...worker, instanceId: null };
  mounted.rerender(view(unknown));
  open();
  mounted.rerender(view({ ...unknown }));
  expect(screen.queryByRole('menu')).toBeNull();
});

it('keeps restrictions keyboard accessible without running a disabled command', () => {
  const onSample = vi.fn();
  const onSelect = vi.fn();
  render(
    <ProcessMonitor
      inventory={inventory}
      selected={worker}
      onSelect={onSelect}
      onSample={onSample}
      sampling
      focusDetails={vi.fn()}
    />,
  );
  const row = screen.getByRole('button', { name: /Inspect Worker/ });
  row.focus();
  fireEvent.keyDown(row, { key: 'ContextMenu' });
  const item = (name: string) => screen.getByRole('menuitem', { name });
  expect(item('Sample now')).toHaveAccessibleDescription('Sampling in progress');
  expect(item('Reveal application')).toHaveAccessibleDescription('No matched application');
  for (const label of ['Sample now', 'Reveal application', 'Quit', 'Restart', 'Force Quit']) {
    expect(item(label)).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(item(label));
    expect(screen.getByRole('menu')).toBeVisible();
  }
  expect(onSample).not.toHaveBeenCalled();
  expect(onSelect).not.toHaveBeenCalled();
  fireEvent.keyDown(item('Inspect'), { key: 'Escape' });
  expect(row).toHaveFocus();
});

it('reports rejected clipboard access without exposing native details', async () => {
  const writeText = vi.fn().mockRejectedValue(Error('private error'));
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  try {
    render(
      <ProcessMonitor
        inventory={inventory}
        selected={worker}
        onSelect={vi.fn()}
        onSample={vi.fn()}
        sampling={false}
        focusDetails={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy PID' }));
    expect(writeText).toHaveBeenCalledWith('7');
    expect(await screen.findByRole('status')).toHaveTextContent('Could not copy the PID.');
    expect(screen.queryByText(/private error/)).toBeNull();
  } finally {
    if (original) Object.defineProperty(navigator, 'clipboard', original);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});

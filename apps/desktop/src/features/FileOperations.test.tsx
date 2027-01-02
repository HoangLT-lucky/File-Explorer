import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { fileOperation } from '../gateway';
import { emptySelection, PageCache } from './explorer-model';
import { FileOperations } from './FileOperations';

vi.mock('../gateway', () => ({ fileOperation: vi.fn() }));
it('requires a decision for each conflict and only submits the host-issued plan', async () => {
  vi.mocked(fileOperation)
    .mockResolvedValueOnce({ history: [] })
    .mockResolvedValueOnce({
      plan: 'fixture',
      operation: 'Copy',
      items: ['a', 'b'].map((name) => ({
        from: '/source/' + name,
        to: '/destination/' + name,
        conflict: true,
      })),
    })
    .mockResolvedValue({});
  render(
    <FileOperations
      snapshot="7"
      selection={emptySelection()}
      cache={new PageCache()}
      total={0}
      refresh={() => {}}
    />,
  );
  const dialog = document.querySelector('dialog')!;
  dialog.showModal = () => {
    dialog.open = true;
  };
  fireEvent.click(screen.getByRole('button', { name: 'File operations' }));
  fireEvent.click(await screen.findByText('Paste'));
  const execute = await screen.findByRole('button', { name: 'Copy' });
  expect(execute).toBeDisabled();
  expect(screen.queryByText(/Undo|Restore from Trash/)).toBeNull();
  fireEvent.change(screen.getAllByRole('combobox')[0]!, { target: { value: 'both' } });
  expect(execute).toBeDisabled();
  fireEvent.click(screen.getByText('Apply to remaining conflicts'));
  fireEvent.click(execute);
  await screen.findByText(/Operation finished/);
  expect(fileOperation).toHaveBeenLastCalledWith('execute', {
    plan: 'fixture',
    confirmation: '',
    decisions: [
      { index: 0, choice: 'both', remaining: true },
      { index: 1, choice: 'both', remaining: false },
    ],
  });
});

function openOperations(selection = emptySelection(), windows = false) {
  render(
    <FileOperations
      snapshot="7"
      selection={selection}
      cache={new PageCache()}
      total={300}
      windows={windows}
      refresh={() => {}}
    />,
  );
  const dialog = document.querySelector('dialog')!;
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
  };
  fireEvent.click(screen.getByRole('button', { name: 'File operations' }));
  return dialog;
}

it('groups all ten actions with distinct decorative icons and disables selection-only actions', async () => {
  vi.mocked(fileOperation).mockReset().mockResolvedValue({ history: [] });
  openOperations();
  await screen.findByText('Operation journal');
  const actionGroups = ['Create', 'Clipboard', 'Organize', 'Remove'].map((name) =>
    screen.getByRole('region', { name }),
  );
  const buttons = actionGroups.flatMap((group) => Array.from(group.querySelectorAll('button')));
  expect(buttons).toHaveLength(10);
  expect(
    new Set(buttons.map((button) => button.querySelector('svg path')?.getAttribute('d'))).size,
  ).toBe(10);
  for (const button of buttons) {
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    if (['New file', 'New folder', 'Paste'].includes(button.textContent!))
      expect(button).toBeEnabled();
    else expect(button).toBeDisabled();
  }
  expect(screen.getByRole('button', { name: 'Delete permanently' })).toHaveClass(
    'operation-destructive',
  );
});

it('retains batch rename, single-item symbolic link and Windows removal semantics', async () => {
  vi.mocked(fileOperation).mockReset().mockResolvedValue({ history: [] });
  openOperations({ anchor: 0, focus: 1, start: 0, end: 1, toggles: new Set() }, true);
  await screen.findByText('Operation journal');
  expect(screen.getByRole('button', { name: 'Batch rename' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Create symbolic link' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Move to Recycle Bin' })).toBeEnabled();
});

it('keeps permanent deletion behind host review and exact confirmation, with cancel focused', async () => {
  vi.mocked(fileOperation)
    .mockReset()
    .mockResolvedValueOnce({ history: [] })
    .mockResolvedValueOnce({
      plan: 'delete-plan',
      operation: 'Delete',
      items: [{ from: '/fixture/file', to: null, conflict: false }],
    })
    .mockResolvedValue({});
  openOperations({ anchor: 0, focus: 0, start: 0, end: 0, toggles: new Set() });
  fireEvent.click(await screen.findByRole('button', { name: 'Delete permanently' }));
  const execute = await screen.findByRole('button', { name: 'Permanently delete' });
  expect(execute).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'delete' } });
  expect(execute).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'DELETE' } });
  expect(execute).toBeEnabled();
  expect(vi.mocked(fileOperation).mock.calls.map(([action]) => action)).toEqual([
    'history',
    'delete',
  ]);
  fireEvent.click(execute);
  await screen.findByText(/Operation finished/);
  expect(fileOperation).toHaveBeenLastCalledWith('execute', {
    plan: 'delete-plan',
    confirmation: 'DELETE',
    decisions: [],
  });
});

it('connects the name form to its footer review button before creating a folder', async () => {
  vi.mocked(fileOperation)
    .mockReset()
    .mockResolvedValueOnce({ history: [] })
    .mockResolvedValueOnce({ operation: 'Folder', plan: 'folder-plan', items: [] });
  openOperations();
  fireEvent.click(await screen.findByRole('button', { name: 'New folder' }));
  const form = document.querySelector('dialog form')!;
  const review = screen.getByRole('button', { name: 'Review plan' });
  expect(review).toHaveAttribute('form', form.id);
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Example' } });
  fireEvent.submit(form);
  await screen.findByRole('heading', { name: 'Review · Create folder' });
  expect(fileOperation).toHaveBeenLastCalledWith('folder', {
    snapshot: '7',
    indices: [],
    names: ['Example'],
  });
});

it('opens interrupted results for inspection without replaying a file operation', async () => {
  vi.mocked(fileOperation)
    .mockReset()
    .mockResolvedValue({
      history: ['Review · Check the original folder and Trash or Recycle Bin.'],
      interrupted: 1,
    });
  const dialog = openOperations();
  expect(await screen.findByRole('alert')).toHaveTextContent('One journal item needs review.');
  expect(dialog.querySelector('details.operation-journal')).toHaveAttribute('open');
  expect(screen.getByText(/Review · Check/)).toBeVisible();
  expect(fileOperation).toHaveBeenCalledTimes(1);
  expect(vi.mocked(fileOperation).mock.calls[0]?.[0]).toBe('history');
});

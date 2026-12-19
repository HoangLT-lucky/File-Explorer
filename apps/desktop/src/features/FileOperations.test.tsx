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

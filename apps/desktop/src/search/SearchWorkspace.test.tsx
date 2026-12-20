import { expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import type { SearchPage } from '@explorer/contracts';
import { SearchWorkspace } from './SearchWorkspace';
import { searchFiles } from '../gateway';
import { directoryChanged } from '../monitoring';

vi.mock('../gateway', () => ({
  browseDirectory: async () => ({ snapshot: '7', path: { Unix: [47, 65] } }),
  releaseDirectory: async () => {},
  searchFiles: vi.fn(),
}));
const hit = {
  relative: 'Trip/holiday.raf',
  kind: 'image',
  bytes: '4096',
  parent: { Unix: [47, 65] },
  rating: 5,
};
const page: SearchPage = {
  hits: [hit],
  more: true,
  changed: 0,
  visited: 51,
  skipped: 0,
  source: 'Direct',
  watching: false,
};
const open = vi.fn();
function Fixture() {
  const [query, edit] = useState('');
  return (
    <SearchWorkspace location={{ label: 'A', path: null }} query={query} edit={edit} open={open} />
  );
}
it('accepts plain keywords, highlights results, saves history and pages within the snapshot', async () => {
  localStorage.clear();
  vi.mocked(searchFiles).mockResolvedValue(page);
  render(<Fixture />);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Global search' }), {
    target: { value: 'holiday' },
  });
  fireEvent.click(screen.getByText('Save search'));
  const submit = screen.getByRole('button', { name: 'Find files' });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  expect(await screen.findByText('holiday', { selector: 'mark' })).toBeVisible();
  expect(screen.getByText('Unsave search')).toBeEnabled();
  fireEvent.click(screen.getByText('Next'));
  await waitFor(() =>
    expect(searchFiles).toHaveBeenLastCalledWith(
      expect.objectContaining({ offset: 50, snapshot: '7' }),
      expect.anything(),
      expect.anything(),
    ),
  );
  fireEvent.click(await screen.findByText('Open folder'));
  expect(open).toHaveBeenCalledWith(hit);
  fireEvent.click(screen.getByText('Clear history'));
  await waitFor(() => expect(localStorage.getItem('explorer.search.history')).toBe('[]'));
  expect(localStorage.getItem('explorer.search.saved')).toContain('holiday');
});
it('shows a progressive hit, cancels a search and exposes watcher invalidation', async () => {
  vi.mocked(searchFiles).mockImplementationOnce(async (_, signal, receive) => {
    receive(page);
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error())));
  });
  render(<Fixture />);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Global search' }), {
    target: { value: 'holiday' },
  });
  const submit = screen.getByText('Find files');
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  await screen.findByText('Open folder');
  fireEvent.click(screen.getByText('Cancel'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Cancelled');
  act(() => directoryChanged(['7']));
  expect(await screen.findByText(/Folder changed/)).toBeVisible();
});

it('builds native search clauses from readable filters, and resets filters when restoring a saved query', async () => {
  localStorage.clear();
  vi.mocked(searchFiles).mockReset().mockResolvedValue(page);
  render(<Fixture />);
  fireEvent.change(screen.getByLabelText('File type'), { target: { value: 'image' } });
  fireEvent.change(screen.getByLabelText('File size'), { target: { value: '>100MB' } });
  fireEvent.change(screen.getByLabelText('Modified'), { target: { value: 'last30days' } });
  const submit = screen.getByRole('button', { name: 'Find files' });
  await waitFor(() => expect(submit).toBeEnabled());
  expect(screen.getByLabelText('Search source').closest('details')).not.toHaveAttribute('open');
  fireEvent.click(screen.getByText('Save search'));
  fireEvent.click(submit);
  await screen.findByText('Open folder');
  expect(searchFiles).toHaveBeenLastCalledWith(
    expect.objectContaining({
      query: 'type:image size:>100MB modified:last30days',
      mode: 'direct',
      snapshot: '7',
    }),
    expect.anything(),
    expect.anything(),
  );
  fireEvent.change(screen.getByLabelText('Saved searches and history'), {
    target: { value: 'type:image size:>100MB modified:last30days' },
  });
  expect(screen.getByLabelText('File type')).toHaveValue('');
  expect(screen.getByLabelText('File size')).toHaveValue('');
  expect(screen.getByLabelText('Modified')).toHaveValue('');
  expect(screen.getByRole('searchbox')).toHaveValue('type:image size:>100MB modified:last30days');
});

it('submits once when Enter in Explorer opens search, after the folder resolves', async () => {
  localStorage.clear();
  vi.mocked(searchFiles).mockReset().mockResolvedValue(page);
  function FromExplorer() {
    const [query, edit] = useState('holiday');
    const [pending, consume] = useState(true);
    return (
      <SearchWorkspace
        location={{ label: 'A', path: null }}
        query={query}
        edit={edit}
        open={open}
        submitOnOpen={pending}
        consumeSubmit={() => consume(false)}
      />
    );
  }
  render(<FromExplorer />);
  await screen.findByText('Open folder');
  expect(searchFiles).toHaveBeenCalledTimes(1);
  expect(searchFiles).toHaveBeenCalledWith(
    expect.objectContaining({ query: 'holiday', mode: 'direct', snapshot: '7' }),
    expect.anything(),
    expect.anything(),
  );
});

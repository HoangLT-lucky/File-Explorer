import { expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import type { BrowsePage, SearchPage, ShellVolumes } from '@explorer/contracts';
import { SearchWorkspace } from './SearchWorkspace';
import { browseDirectory, releaseDirectory, searchFiles } from '../gateway';
import { directoryChanged } from '../monitoring';

vi.mock('../gateway', () => ({
  browseDirectory: vi.fn(async () => ({ snapshot: '7', path: { Unix: [47, 65] } })),
  releaseDirectory: vi.fn(async () => {}),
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

const unix = (s: string) => ({ Unix: [...new TextEncoder().encode(s)] });
const external = (name: string, type = 'External') => ({
  label: name,
  mount: unix('/Volumes/' + name),
  kind: type,
  capacityError: false,
});
const inventory: ShellVolumes = {
  labels: ['One', 'Two'],
  volumes: [external('One'), external('Two')],
  complete: true,
  unavailableCount: 0,
};
function Scopes() {
  const [query, edit] = useState('holiday');
  return (
    <SearchWorkspace
      inventory={inventory}
      location={{ label: 'A', path: unix('/A') }}
      query={query}
      edit={edit}
      open={open}
    />
  );
}
const browsed = (path: BrowsePage['path'], snapshot: string): BrowsePage => ({
  path,
  snapshot,
  entries: [],
  errors: '0',
  location: '',
  offset: 0,
  partial: false,
  total: 0,
});
it('searches each selected drive separately, uses the selected snapshot, and pages within each result group', async () => {
  localStorage.clear();
  vi.mocked(browseDirectory).mockImplementation(async (req) =>
    browsed(
      req.path ?? unix('/A'),
      req.location === 'One' ? '11' : req.location === 'Two' ? '12' : '7',
    ),
  );
  vi.mocked(searchFiles)
    .mockReset()
    .mockImplementation(async (req) => ({
      ...page,
      hits: [
        {
          ...hit,
          relative: req.snapshot + '.raf',
          parent: req.snapshot === '11' ? unix('/Volumes/One') : unix('/Volumes/Two'),
        },
      ],
    }));
  render(<Scopes />);
  fireEvent.click(screen.getByText('Choose locations'));
  fireEvent.click(screen.getByText('All mounted drives'));
  fireEvent.click(screen.getByText('Done'));
  fireEvent.click(screen.getByText('Find files'));
  await screen.findByLabelText('Results by location');
  expect(searchFiles).toHaveBeenCalledTimes(2);
  expect(vi.mocked(searchFiles).mock.calls.map(([req]) => req.snapshot)).toEqual(['11', '12']);
  expect(releaseDirectory).toHaveBeenCalledWith('11');
  expect(releaseDirectory).toHaveBeenCalledWith('12');
  fireEvent.change(screen.getByLabelText('Results by location'), { target: { value: '1' } });
  expect(screen.getByText('12.raf')).toBeVisible();
  fireEvent.click(screen.getByText('Next'));
  await waitFor(() =>
    expect(searchFiles).toHaveBeenLastCalledWith(
      expect.objectContaining({ snapshot: '12', offset: 50 }),
      expect.anything(),
      expect.anything(),
    ),
  );
  await screen.findByText('Open folder');
  fireEvent.click(screen.getByText('Open folder'));
  expect(open).toHaveBeenLastCalledWith(expect.objectContaining({ parent: unix('/Volumes/Two') }));
});
it('continues after an inaccessible location and allows clearing or choosing a single drive', async () => {
  vi.mocked(browseDirectory).mockImplementation(async (req) => {
    if (req.location === 'One') throw Error('Disconnected');
    return browsed(req.path ?? unix('/A'), '12');
  });
  vi.mocked(searchFiles).mockReset().mockResolvedValue(page);
  render(<Scopes />);
  fireEvent.click(screen.getByText('Choose locations'));
  fireEvent.click(screen.getByText('All mounted drives'));
  fireEvent.click(screen.getByText('Find files'));
  expect(await screen.findByRole('alert')).toHaveTextContent('/Volumes/One');
  expect(searchFiles).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText('Clear selection'));
  await waitFor(() => expect(screen.getByText('Find files')).toBeDisabled());
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Drives & locations' })).getByRole('checkbox', {
      name: /Two/,
    }),
  );
  await waitFor(() => expect(screen.getByText('Find files')).toBeEnabled());
  fireEvent.click(screen.getByText('Find files'));
  await screen.findByText('Open folder');
  expect(searchFiles).toHaveBeenLastCalledWith(
    expect.objectContaining({ snapshot: '12' }),
    expect.anything(),
    expect.anything(),
  );
});
it('validates a custom folder through native browsing and remembers it', async () => {
  localStorage.clear();
  vi.mocked(browseDirectory).mockImplementation(async (req) =>
    browsed(req.path ?? unix(req.location), '20'),
  );
  vi.mocked(searchFiles).mockReset().mockResolvedValue(page);
  render(<Scopes />);
  fireEvent.click(screen.getByText('Choose locations'));
  fireEvent.click(screen.getByText('Clear selection'));
  fireEvent.change(screen.getByLabelText('Custom folder path'), {
    target: { value: '/Volumes/One/Photos' },
  });
  fireEvent.click(screen.getByText('Browse path'));
  await waitFor(() => expect(screen.getByText('Add this folder')).toBeEnabled());
  fireEvent.click(screen.getByText('Add this folder'));
  await waitFor(() => expect(screen.getByText('Find files')).toBeEnabled());
  expect(localStorage.getItem('explorer.search.locations')).toContain('/Volumes/One/Photos');
  fireEvent.click(screen.getByText('Find files'));
  await screen.findByText('Open folder');
  expect(browseDirectory).toHaveBeenCalledWith(
    expect.objectContaining({ path: unix('/Volumes/One/Photos') }),
    expect.anything(),
  );
});

it('can search only immediate files and requires direct mode for nonrecursive search', async () => {
  vi.mocked(browseDirectory).mockResolvedValue(browsed(unix('/A'), '7'));
  vi.mocked(searchFiles).mockReset().mockResolvedValue(page);
  render(<Scopes />);
  fireEvent.click(screen.getByLabelText('Include subfolders'));
  expect(screen.getByLabelText('Search source')).toBeDisabled();
  await waitFor(() => expect(screen.getByText('Find files')).toBeEnabled());
  fireEvent.click(screen.getByText('Find files'));
  await screen.findByText('Open folder');
  expect(searchFiles).toHaveBeenLastCalledWith(
    expect.objectContaining({ mode: 'direct', includeSubfolders: false }),
    expect.anything(),
    expect.anything(),
  );
});

import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PreviewPanel } from './Preview';
import { DocumentView } from './Document';
import { loadPreview } from '../gateway';
import type { PreviewTarget } from '../workspaces/NativeDirectory';
vi.mock('../gateway', () => ({ loadPreview: vi.fn() }));
const target: PreviewTarget = {
  index: 0,
  snapshot: '1',
  total: 4,
  entry: { id: '1', name: 'file.html', kind: 'File', path: { Unix: [1] }, bytes: '1024' },
  move: async () => false,
};
const view = {
  kind: 'code',
  extension: 'html',
  searchable: true,
  playback: false,
  pages: 1,
  zoom: true,
  url: undefined,
};
it('cancels stale work, keeps code inert and finds literal text across sections', async () => {
  const load = vi.mocked(loadPreview);
  load
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockResolvedValueOnce({
      ...view,
      text: '<script>alert(1)</script> ' + 'x'.repeat(8200) + '[safe]',
    });
  const { rerender, container, unmount } = render(
    <PreviewPanel target={target} open={() => {}} queue={() => {}} />,
  );
  await waitFor(() => expect(load).toHaveBeenCalledOnce());
  rerender(<PreviewPanel target={{ ...target, index: 1 }} open={() => {}} queue={() => {}} />);
  expect(load.mock.calls[0]![3].aborted).toBe(true);
  const input = await screen.findByRole('searchbox');
  expect(container.querySelector('script')).toBeNull();
  expect(container.querySelector('pre')).toHaveTextContent('<script>alert(1)</script>');
  fireEvent.change(input, { target: { value: '[safe]' } });
  expect(container.querySelector('mark')).toHaveTextContent('[safe]');
  unmount();
  expect(load.mock.calls[1]![3].aborted).toBe(true);
});
it('pages the table, renders formulas literally and finds cells beyond the visible rows', () => {
  const rows = Array.from({ length: 1024 }, (_, i) => [String(i), '=1+1']);
  const { container } = render(<DocumentView view={{ ...view, kind: 'table', rows }} zoom={125} />);
  expect(screen.getAllByRole('row')).toHaveLength(10);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '1023' } });
  expect(container.querySelector('mark')).toHaveTextContent('1023');
  expect(screen.getAllByRole('row')).toHaveLength(4);
  expect(screen.getAllByText('=1+1')).toHaveLength(4);
});
it('uses native playback controls and keeps properties available on codec errors', async () => {
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.mocked(loadPreview).mockResolvedValueOnce({
    ...view,
    kind: 'audio',
    extension: 'flac',
    playback: true,
    url: 'preview://localhost/token',
  });
  const { container } = render(<PreviewPanel target={target} open={() => {}} queue={() => {}} />);
  await waitFor(() => expect(container.querySelector('audio')).toHaveAttribute('controls'));
  fireEvent.error(container.querySelector('audio')!);
  expect(screen.getByText(/Playback unavailable/)).toBeVisible();
  expect(screen.getByText('Logical size')).toBeVisible();
  expect(pause).toHaveBeenCalledOnce();
});

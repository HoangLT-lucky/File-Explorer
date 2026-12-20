import { it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PreviewPanel } from './Preview';
import { DocumentView } from './Document';
import { loadPreview, loadThumbnail } from '../gateway';
import type { PreviewTarget } from '../workspaces/NativeDirectory';
vi.mock('../gateway', () => ({ loadPreview: vi.fn(), loadThumbnail: vi.fn() }));
beforeEach(() => {
  vi.mocked(loadPreview).mockReset();
  vi.mocked(loadThumbnail).mockReset();
});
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

it('retains online-only file properties without reading or offering system actions', () => {
  const unavailable: PreviewTarget = {
    ...target,
    previewAllowed: false,
    systemAllowed: false,
    entry: { ...target.entry, name: 'Offline.ARW', availability: 'CloudOnly', readOnly: true },
  };
  render(<PreviewPanel target={unavailable} open={vi.fn()} queue={vi.fn()} />);
  expect(screen.getByRole('heading', { name: 'Offline.ARW' })).toBeVisible();
  expect(screen.getByText('Logical size')).toBeVisible();
  expect(screen.getAllByText('Online only').length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: /Open image viewer|Quick preview/ })).toBeNull();
  expect(loadPreview).not.toHaveBeenCalled();
  expect(loadThumbnail).not.toHaveBeenCalled();
});

it('loads only selected image metadata, reuses thumbnail delivery, and exposes contextual actions', async () => {
  const image: PreviewTarget = { ...target, entry: { ...target.entry, name: 'Photo.ARW' } };
  const open = vi.fn(),
    queue = vi.fn(),
    system = vi.fn();
  vi.mocked(loadThumbnail).mockResolvedValue('thumbnail://fixture');
  vi.mocked(loadPreview).mockResolvedValue({
    ...view,
    kind: 'properties',
    extension: 'arw',
    image: {
      width: 6000,
      height: 4000,
      orientation: 6,
      profile: 'sRGB',
      raw: true,
      histogram: [],
      fields: [
        ['EXIF', 'Make', 'Sony'],
        ['EXIF', 'Model', 'ILCE-6600'],
        ['EXIF', 'LensModel', 'Example 35 mm'],
        ['EXIF', 'ISO', '100'],
        ['EXIF', 'ExposureTime', '0.004'],
        ['EXIF', 'FNumber', '2.8'],
        ['EXIF', 'GPSLatitude', '12'],
      ],
    },
  });
  const panel = render(<PreviewPanel target={image} open={open} queue={queue} system={system} />);
  await screen.findByText('Sony ILCE-6600');
  expect(screen.getByText('4000 × 6000 px')).toBeVisible();
  expect(screen.getAllByText('Example 35 mm')[0]).toBeVisible();
  expect(screen.getByText('1/250 s')).toBeVisible();
  expect(screen.getByText('GPSLatitude')).not.toBeVisible();
  expect(loadPreview).toHaveBeenCalledWith('1', 0, 1, expect.any(AbortSignal), {
    metadataOnly: true,
    prefetch: false,
  });
  expect(panel.container.querySelector('.native-file-thumbnail')).toHaveAttribute(
    'src',
    'thumbnail://fixture',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open image viewer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Selected item system actions' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add to review queue' }));
  expect(open).toHaveBeenCalledOnce();
  expect(system).toHaveBeenCalledOnce();
  expect(queue).toHaveBeenCalledOnce();
});

it('aborts obsolete metadata, keeps file properties on failure, and retries only when asked', async () => {
  const first: PreviewTarget = { ...target, entry: { ...target.entry, name: 'Old.jpg' } };
  let resolve!: (view: Awaited<ReturnType<typeof loadPreview>>) => void;
  vi.mocked(loadPreview)
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    )
    .mockResolvedValueOnce({ ...view, kind: 'properties', extension: 'png', error: 'unavailable' })
    .mockResolvedValueOnce({
      ...view,
      kind: 'properties',
      extension: 'png',
      image: {
        width: 320,
        height: 200,
        orientation: 1,
        profile: 'sRGB',
        raw: false,
        fields: [],
        histogram: [],
      },
    });
  const panel = render(<PreviewPanel target={first} open={vi.fn()} queue={vi.fn()} />);
  await waitFor(() => expect(loadPreview).toHaveBeenCalledOnce());
  const oldSignal = vi.mocked(loadPreview).mock.calls[0]![3];
  panel.rerender(
    <PreviewPanel
      target={{ ...first, index: 1, entry: { ...first.entry, name: 'Current.png' } }}
      open={vi.fn()}
      queue={vi.fn()}
    />,
  );
  expect(oldSignal.aborted).toBe(true);
  resolve({
    ...view,
    kind: 'properties',
    extension: 'jpg',
    image: {
      width: 999,
      height: 999,
      orientation: 1,
      profile: 'stale',
      raw: false,
      fields: [],
      histogram: [],
    },
  });
  await screen.findByText('Image metadata unavailable.');
  expect(screen.queryByText('999 × 999 px')).toBeNull();
  expect(screen.getByText('Logical size')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Retry metadata' }));
  await screen.findByText('320 × 200 px');
  expect(loadPreview).toHaveBeenCalledTimes(3);
});

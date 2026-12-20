import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FileVisual } from './FileVisual';
import { loadThumbnail } from '../gateway';
import type { FileItem } from './demo-data';
import {
  fileExtension,
  isRawExtension,
  supportsThumbnail,
  thumbnailBadge,
  thumbnailPixels,
} from './media-formats';

vi.mock('../gateway', () => ({ loadThumbnail: vi.fn() }));
const load = vi.mocked(loadThumbnail);
const file: FileItem = {
  id: 4,
  name: 'hidden',
  extension: 'ARW',
  kind: 'File',
  size: '',
  bytes: 0,
  modified: '',
  icon: 'document',
  thumbnailSnapshot: '42',
  windows: false,
};
beforeEach(() => load.mockReset());
afterEach(cleanup);

it('classifies all advertised formats with explicit Windows fallback and DPI buckets', () => {
  expect(isRawExtension(fileExtension('hidden', 'NRW'))).toBe(true);
  expect(thumbnailBadge('sr2')).toBe('RAW');
  expect(thumbnailBadge('mov')).toBe('Video');
  expect(supportsThumbnail('mp4', false)).toBe(true);
  expect(supportsThumbnail('mp4', true)).toBe(false);
  expect(supportsThumbnail('pdf', true)).toBe(false);
  expect(supportsThumbnail('jpe', true)).toBe(true);
  expect(supportsThumbnail('txt', false)).toBe(false);
  expect([thumbnailPixels(110, 1), thumbnailPixels(110, 2), thumbnailPixels(240, 2)]).toEqual([
    128, 256, 512,
  ]);
});
it('does not schedule unsupported types and preserves their format artwork', () => {
  const view = render(<FileVisual thumbnail file={{ ...file, extension: 'mp4', windows: true }} />);
  expect(view.container.querySelector('.art-video')).not.toBeNull();
  expect(view.container.querySelector('[data-preview-state]')).toBeNull();
  expect(load).not.toHaveBeenCalled();
});
it('keeps RAW artwork when content is unavailable', async () => {
  load.mockResolvedValue(undefined);
  const view = render(<FileVisual thumbnail file={file} />);
  await waitFor(() =>
    expect(
      view.container.querySelector('[data-preview-state="unavailable"] .art-raw'),
    ).not.toBeNull(),
  );
  expect(view.container.querySelector('.native-file-thumbnail')).toBeNull();
});
it('retries one failed single-use resource and stops after the second failure', async () => {
  load.mockResolvedValueOnce('thumbnail://first').mockResolvedValueOnce('thumbnail://second');
  const view = render(<FileVisual thumbnail file={file} />);
  await waitFor(() =>
    expect(view.container.querySelector('.native-file-thumbnail')).toHaveAttribute(
      'src',
      'thumbnail://first',
    ),
  );
  fireEvent.error(view.container.querySelector('.native-file-thumbnail')!);
  await waitFor(() =>
    expect(view.container.querySelector('.native-file-thumbnail')).toHaveAttribute(
      'src',
      'thumbnail://second',
    ),
  );
  fireEvent.error(view.container.querySelector('.native-file-thumbnail')!);
  expect(view.container.querySelector('[data-preview-state="unavailable"]')).not.toBeNull();
  expect(load).toHaveBeenCalledTimes(2);
});
it('aborts a superseded source and never publishes its late image', async () => {
  let resolve!: (url: string) => void;
  load
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    )
    .mockResolvedValueOnce('thumbnail://current');
  const view = render(<FileVisual thumbnail file={file} />);
  await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
  const signal = load.mock.calls[0]![4];
  view.rerender(<FileVisual thumbnail file={{ ...file, thumbnailSnapshot: '43' }} />);
  expect(signal.aborted).toBe(true);
  resolve('thumbnail://stale');
  await waitFor(() =>
    expect(view.container.querySelector('.native-file-thumbnail')).toHaveAttribute(
      'src',
      'thumbnail://current',
    ),
  );
});

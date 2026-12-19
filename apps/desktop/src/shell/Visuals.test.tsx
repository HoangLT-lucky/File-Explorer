import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { FileItem } from '../features/demo-data';
import { FileArtwork, FolderIcon } from './Visuals';

const item: FileItem = {
  id: 1,
  name: 'Sample',
  kind: 'File',
  icon: 'document',
  modified: '',
  size: '',
  bytes: 0,
};
it('keeps file categories visually distinct even with hidden extensions', () => {
  const extensions = [
    'FLAC',
    'mov',
    'TSX',
    'arw',
    'jpg',
    'svg',
    'key',
    'db',
    'pkg',
    '7z',
    'docx',
    'md',
    'xlsx',
    'otf',
    'dmg',
    'plist',
  ];
  for (const thumbnail of [true, false]) {
    const view = render(
      <>
        {extensions.map((extension) => (
          <FileArtwork key={extension} file={{ ...item, extension }} thumbnail={thumbnail} />
        ))}
      </>,
    );
    const sources = [...view.container.querySelectorAll('img')].map((image) =>
      image.getAttribute('src'),
    );
    expect(sources.every(Boolean)).toBe(true);
    expect(new Set(sources).size).toBe(extensions.length);
    view.unmount();
  }
});
it('defaults to plain folders and supports Unicode initials or symbols', () => {
  const view = render(<FolderIcon name=".Ảnh" />);
  expect(view.container.querySelector('.folder-initial,.ui-icon')).toBeNull();
  view.rerender(<FolderIcon name=".Ảnh" mark="initial" />);
  expect(view.container.querySelector('.folder-initial')).toHaveTextContent('Ả');
  view.rerender(<FolderIcon name=".Ảnh" mark="plain" />);
  expect(view.container.querySelector('.folder-initial,.ui-icon')).toBeNull();
  view.rerender(<FolderIcon name=".Ảnh" mark="photos" />);
  expect(view.container.querySelector('.ui-icon')).not.toBeNull();
  expect(view.container.firstChild).toHaveAttribute('aria-hidden', 'true');
});

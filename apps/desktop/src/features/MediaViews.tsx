import { useState } from 'react';
import { Button, Icon, IconButton } from '@explorer/ui';
import type { FileItem } from './demo-data';
import { FileVisual } from './FileVisual';
export function GalleryView({
  count,
  getFile,
  active,
  onSelect,
}: {
  count: number;
  getFile: (i: number) => FileItem;
  active: number;
  onSelect: (i: number) => void;
}) {
  const [compare, setCompare] = useState(false);
  const file = getFile(active);
  const start = Math.max(0, Math.min(count - 10, active - 4));
  return (
    <div className="media-gallery">
      <div className="gallery-command">
        <span>{file.name}</span>
        <Button aria-pressed={compare} onClick={() => setCompare(!compare)}>
          <Icon name="compare" />
          {compare ? 'Single image' : 'Compare'}
        </Button>
      </div>
      <div className={`gallery-stage ${compare ? 'comparing' : ''}`}>
        <FileVisual file={file} thumbnail />
        {compare && <FileVisual file={getFile(Math.min(count - 1, active + 1))} thumbnail />}
      </div>
      <div className="gallery-caption">
        <span>Original synthetic illustration</span>
        <span>
          {active + 1} / {count} · Fit to window
        </span>
      </div>
      <div
        className="filmstrip"
        role="listbox"
        aria-label="Filmstrip"
        tabIndex={0}
        aria-activedescendant={`film-${active}`}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onSelect(Math.max(0, Math.min(count - 1, active + (e.key === 'ArrowRight' ? 1 : -1))));
          }
        }}
      >
        <IconButton
          label="Previous image"
          disabled={active === 0}
          onClick={() => onSelect(active - 1)}
        >
          <Icon name="back" />
        </IconButton>
        {Array.from({ length: Math.min(10, count) }, (_, n) => n + start).map((i) => (
          <button
            role="option"
            aria-selected={i === active}
            id={`film-${i}`}
            tabIndex={-1}
            key={i}
            onClick={() => onSelect(i)}
          >
            <FileVisual file={getFile(i)} thumbnail />
          </button>
        ))}
        <IconButton
          label="Next image"
          disabled={active === count - 1}
          onClick={() => onSelect(active + 1)}
        >
          <Icon name="forward" />
        </IconButton>
      </div>
    </div>
  );
}
export function ColumnView({
  files,
  onSelect,
  active,
}: {
  files: FileItem[];
  onSelect: (i: number) => void;
  active: number;
}) {
  const [folder, setFolder] = useState('Fieldwork');
  return (
    <div className="column-browser">
      <div className="folder-column" aria-label="Folders">
        {['Fieldwork', 'Brand & identity', 'Deliverables', 'References'].map((name) => (
          <Button
            key={name}
            aria-current={folder === name ? 'page' : undefined}
            onClick={() => setFolder(name)}
          >
            <Icon name="folder" />
            <span>{name}</span>
            <Icon name="forward" />
          </Button>
        ))}
      </div>
      <div
        className="file-column"
        role="listbox"
        aria-label={`${folder} files`}
        tabIndex={0}
        aria-activedescendant={`column-file-${active}`}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            onSelect(
              Math.max(0, Math.min(files.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))),
            );
          }
        }}
      >
        {files.map((f, i) => (
          <button
            key={f.id}
            role="option"
            aria-selected={active === i}
            id={`column-file-${i}`}
            tabIndex={-1}
            onClick={() => onSelect(i)}
          >
            <FileVisual file={f} />
            <span>{f.name}</span>
          </button>
        ))}
      </div>
      <div className="column-preview">
        <FileVisual file={files[active] ?? files[0]!} thumbnail />
        <strong>{files[active]?.name}</strong>
        <span>{files[active]?.size}</span>
      </div>
    </div>
  );
}

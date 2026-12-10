import { Icon, IconButton } from '@explorer/ui';
import { FileVisual } from './FileVisual';
import type { FileItem } from './demo-data';
export function Inspector({ file, onClose }: { file: FileItem | undefined; onClose: () => void }) {
  return (
    <aside className="inspector" aria-label="Preview and properties">
      <header>
        <span>Inspector</span>
        <IconButton label="Close inspector" onClick={onClose}>
          <Icon name="close" />
        </IconButton>
      </header>
      {file ? (
        <>
          <div className="inspector-preview">
            <FileVisual file={file} thumbnail />
          </div>
          <div className="inspector-identity">
            <h2>{file.name}</h2>
            <p>
              {file.kind} <span>·</span> {file.size}
            </p>
            {file.rating && (
              <div className="rating" aria-label={`${file.rating} stars`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <Icon key={i} name="star" className={i < file.rating! ? 'rated' : ''} />
                ))}
              </div>
            )}
          </div>
          <details open>
            <summary>Information</summary>
            <dl>
              <dt>Kind</dt>
              <dd>{file.kind}</dd>
              <dt>Size</dt>
              <dd>{file.size}</dd>
              <dt>Created</dt>
              <dd>Dec 3, 2026</dd>
              <dt>Modified</dt>
              <dd>{file.modified}</dd>
              <dt>Where</dt>
              <dd>Studio / Fieldwork</dd>
              {file.photo !== undefined && (
                <>
                  <dt>Dimensions</dt>
                  <dd>6,000 × 4,000</dd>
                  <dt>Color space</dt>
                  <dd>Adobe RGB</dd>
                </>
              )}
            </dl>
          </details>
          {file.photo !== undefined && (
            <>
              <details open>
                <summary>Camera</summary>
                <dl>
                  <dt>Camera</dt>
                  <dd>Sony α7 IV</dd>
                  <dt>Lens</dt>
                  <dd>FE 35mm F1.4 GM</dd>
                  <dt>Exposure</dt>
                  <dd>1/250 sec · ƒ/5.6</dd>
                  <dt>ISO</dt>
                  <dd>100</dd>
                  <dt>Focal length</dt>
                  <dd>35 mm</dd>
                </dl>
              </details>
              <details open>
                <summary>
                  Histogram <span>Illustrative</span>
                </summary>
                <svg
                  className="histogram"
                  viewBox="0 0 220 58"
                  role="img"
                  aria-label="Illustrative luminance histogram, not computed from the sample"
                >
                  <path d="M0 56 6 52 10 54 16 42 22 48 30 26 34 40 42 23 46 30 52 14 60 28 68 6 72 23 80 9 88 29 96 18 102 34 110 22 118 40 124 31 132 42 140 24 148 36 154 18 160 28 166 40 172 30 180 46 188 39 194 48 202 50 210 53 220 55V58H0Z" />
                </svg>
              </details>
            </>
          )}
          <details open>
            <summary>Tags</summary>
            <div className="inspector-tags">
              <span className="tag-dot" />
              Fieldwork <span className="tag-neutral">2026</span>
              {file.tag && <span className="tag-neutral">{file.tag}</span>}
            </div>
          </details>
          <details>
            <summary>Permissions</summary>
            <dl>
              <dt>Access</dt>
              <dd>Read & write</dd>
              <dt>Owner</dt>
              <dd>Demo user</dd>
            </dl>
          </details>
          <p className="inspector-disclaimer">Synthetic file and metadata. No files are read.</p>
        </>
      ) : (
        <div className="inspector-unselected">
          <Icon name="inspector" />
          <h2>Nothing selected</h2>
          <p>Select a file to see its preview and properties.</p>
        </div>
      )}
    </aside>
  );
}

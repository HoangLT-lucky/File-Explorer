import { useState } from 'react';
import { Icon, Button } from '@explorer/ui';
const categories = [
  {
    name: 'Photography',
    size: 284,
    files: '12,408 files',
    detail: 'RAW originals, selects and exports',
  },
  { name: 'Video', size: 186, files: '318 files', detail: 'Footage and project renders' },
  { name: 'Documents', size: 96, files: '6,241 files', detail: 'Projects, research and archives' },
  {
    name: 'Applications',
    size: 76,
    files: '84 applications',
    detail: 'Installed tools and support files',
  },
];
export function StorageWorkspace() {
  const [active, setActive] = useState(0);
  const category = categories[active]!;
  return (
    <div className="storage-workspace">
      <div className="workspace-heading">
        <div>
          <div className="eyebrow">Storage overview</div>
          <h1>Room for what’s next.</h1>
          <p>Understand your space, before you make changes.</p>
        </div>
        <Button onClick={() => setActive(0)}>
          <Icon name="refresh" />
          Reset selection
        </Button>
      </div>
      <section className="volume-summary">
        <span className="volume-icon">
          <Icon name="drive" />
        </span>
        <div>
          <h2>Macintosh HD</h2>
          <p>Internal SSD · APFS · Synthetic volume</p>
        </div>
        <div className="volume-total">
          <strong>
            642 <small>GB</small>
          </strong>
          <span>of 1 TB used</span>
        </div>
      </section>
      <div className="capacity-track" aria-label="64.2% of capacity used">
        <span style={{ width: '64.2%' }} />
      </div>
      <div className="storage-legend">
        <span>642 GB used</span>
        <span>358 GB available</span>
      </div>
      <div className="storage-map" aria-label="Storage categories">
        {categories.map((c, i) => (
          <button
            key={c.name}
            className={`storage-block category-${i}`}
            aria-pressed={active === i}
            onClick={() => setActive(i)}
          >
            <Icon name={i === 0 ? 'image' : i === 1 ? 'video' : i === 2 ? 'document' : 'app'} />
            <strong>{c.name}</strong>
            <span>{c.size} GB</span>
            <small>{c.files}</small>
          </button>
        ))}
      </div>
      <section className="storage-selection">
        <div>
          <h2>
            {category.name} <span>{category.size} GB</span>
          </h2>
          <p>{category.detail}</p>
        </div>
        <span className="demo-label">Illustrative allocation</span>
      </section>
      <h3 className="section-title">Largest files in {category.name.toLowerCase()}</h3>
      <div className="largest-files">
        {[
          'Fieldwork — original capture',
          'Studio archive — November',
          'Campaign — final delivery',
        ].map((name, i) => (
          <div key={name}>
            <Icon name={active === 1 ? 'video' : 'archive'} />
            <span>{name}</span>
            <div className="size-meter">
              <i style={{ width: `${90 - i * 25}%` }} />
            </div>
            <strong>{[42.8, 28.6, 14.2][i]} GB</strong>
          </div>
        ))}
      </div>
      <p className="workspace-footnote">
        <Icon name="info" />
        Design preview. Sizes are synthetic; no disk scan or deletion is performed.
      </p>
    </div>
  );
}

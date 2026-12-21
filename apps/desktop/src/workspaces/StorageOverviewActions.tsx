import { Icon } from '@explorer/ui';
import { storageViewIcons, type StorageView } from '../features/storage-views';

const tasks: { view: StorageView; description: string }[] = [
  { view: 'Large Files', description: 'Rank files by observed size' },
  { view: 'Largest Folders', description: 'Explore directory sizes' },
  { view: 'Duplicate Files', description: 'Compare file contents' },
  { view: 'Unused Files', description: 'Review inferred inactivity' },
  { view: 'Forgotten Downloads', description: 'Find older downloads' },
  { view: 'File Types and Age', description: 'Explore observed file breakdown' },
];

export function StorageOverviewActions({
  open,
  reviewedCount,
}: {
  open: (section: StorageView) => void;
  reviewedCount: number;
}) {
  return (
    <div className="storage-overview-actions">
      <section className="storage-observations-panel" aria-label="Find files">
        <header className="storage-panel-heading">
          <h2>Find files</h2>
        </header>
        <div className="storage-task-grid">
          {tasks.map(({ view, description }) => (
            <button
              key={view}
              type="button"
              className="storage-task"
              onClick={() => open(view)}
              aria-label={'Open ' + view}
            >
              <span className="storage-task-icon">
                <Icon name={storageViewIcons[view]} />
              </span>
              <span>
                <strong>{view}</strong>
                <small>{description}</small>
              </span>
              <Icon name="forward" />
            </button>
          ))}
        </div>
      </section>
      <section className="storage-cleanup-panel" aria-label="Cleanup shortcuts">
        <header className="storage-panel-heading">
          <h2>Cleanup</h2>
        </header>
        <div className="storage-task-grid">
          <button
            type="button"
            className="storage-task"
            onClick={() => open('Cleanup Review')}
            aria-label="Open Cleanup Review"
          >
            <span className="storage-task-icon">
              <Icon name="checklist" />
            </span>
            <span>
              <strong>Cleanup Review</strong>
              <small>Scan and review candidates before moving to Trash</small>
            </span>
            <Icon name="forward" />
          </button>
          <button
            type="button"
            className="storage-task"
            onClick={() => open('Review Queue')}
            aria-label="Open Review Queue"
          >
            <span className="storage-task-icon">
              <Icon name="clipboard" />
            </span>
            <span>
              <strong>Review Queue</strong>
              <small>
                {reviewedCount} queued reference{reviewedCount === 1 ? '' : 's'}
              </small>
            </span>
            <Icon name="forward" />
          </button>
          <button
            type="button"
            className="storage-task"
            onClick={() => open('Exclusions and Protected Files')}
            aria-label="Open Exclusions and Protected Files"
          >
            <span className="storage-task-icon">
              <Icon name="lock" />
            </span>
            <span>
              <strong>Exclusions and Protected Files</strong>
              <small>Review scan rules and always-on cleanup protection</small>
            </span>
            <Icon name="forward" />
          </button>
        </div>
      </section>
    </div>
  );
}

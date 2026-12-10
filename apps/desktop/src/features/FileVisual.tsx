import { Icon } from '@explorer/ui';
import type { FileItem } from './demo-data';
import { photoUrl } from './demo-data';
export function FileVisual({ file, thumbnail = false }: { file: FileItem; thumbnail?: boolean }) {
  if (file.photo !== undefined)
    return (
      <img
        className={thumbnail ? 'file-thumbnail' : 'file-miniature'}
        src={photoUrl(file.photo)}
        alt=""
        draggable={false}
      />
    );
  return (
    <span className={`file-visual file-${file.icon} ${thumbnail ? 'large' : ''}`}>
      <Icon name={file.icon} />
      {thumbnail && file.icon !== 'folder' && (
        <small>{file.name.split('.').at(-1)?.toUpperCase()}</small>
      )}
    </span>
  );
}

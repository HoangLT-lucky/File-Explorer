import { folderSymbols } from './folder-marks';
import { Icon, type IconName } from '@explorer/ui';
import type { FileItem } from '../features/demo-data';
import { fileExtension, rawExtensions } from '../features/media-formats';

const assets = import.meta.glob<string>(
  ['../ui-assets/{navigation,files,formats}/*.svg', '!../ui-assets/files/folder-*.svg'],
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
);

function Glyph({ path }: { path: string }) {
  const mask = 'url("' + assets['../ui-assets/' + path + '.svg'] + '")';
  return (
    <span
      className="flat-glyph"
      aria-hidden="true"
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    />
  );
}

const symbols: Record<string, string> = {
  Explorer: 'folder-open',
  Gallery: 'images-square',
  Photography: 'camera',
  Search: 'magnifying-glass',
  Storage: 'chart-pie-slice',
  Duplicates: 'stack',
  Activity: 'pulse',
  Settings: 'gear-six',
  Home: 'house',
  Desktop: 'desktop',
  Downloads: 'download-simple',
  Pictures: 'image',
  Volumes: 'hard-drives',
};
export function NavigationIcon({
  name,
  fallback = 'folder',
}: {
  name: string;
  fallback?: IconName;
}) {
  if (name === 'Applications') return <Icon name="app" />;
  if (name === 'System Monitor') return <Icon name="activity" />;
  return symbols[name] ? <Glyph path={'navigation/' + symbols[name]} /> : <Icon name={fallback} />;
}

export function FolderIcon({
  windows = navigator.platform.startsWith('Win'),
  mark = '',
  name = '',
}: {
  windows?: boolean;
  mark?: string;
  name?: string;
}) {
  const platform = windows ? 'windows' : 'mac';
  const symbol = Object.hasOwn(folderSymbols, mark)
    ? folderSymbols[mark as keyof typeof folderSymbols]
    : undefined;
  // Initials are decorative. Never infer the folder's purpose or change its name.
  const initial = mark !== 'initial' ? '' : name.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase();
  return (
    <span className="folder-art" data-platform={platform} aria-hidden="true">
      <svg className="flat-folder" data-mark={mark || 'plain'} viewBox="0 0 80 80">
        <path fill="var(--folder-tab)" d="M3 19q0-7 7-7h19q3 0 6 3l6 6h29q7 0 7 7v30H3Z" />
        <rect x="3" y="25" width="74" height="43" rx="7" fill="var(--folder-fill)" />
      </svg>
      {symbol ? (
        <Icon name={symbol} />
      ) : (
        initial && <span className="folder-initial">{initial}</span>
      )}
    </span>
  );
}

const formats = {
  audio: 'mp3 m4a wav flac aif aiff ogg opus aac wma alac mid midi',
  video: 'mp4 mov mkv webm avi m4v mpg mpeg wmv 3gp mts m2ts',
  code: 'js ts jsx tsx py rs swift html htm css scss c h cpp hpp cs go sh rb php java kt sql lua vue svelte json xml yaml yml',
  raw: rawExtensions,
  photo: 'jpg jpeg jpe png webp gif bmp tif tiff avif heic heif jxl ico',
  vector: 'svg ai eps sketch fig',
  presentation: 'ppt pptx odp key',
  database: 'db sqlite sqlite3 mdb accdb',
  package: 'pkg app apk exe msi msix deb rpm',
  archive: '7z rar gz tgz tar bz2 xz zst',
  book: 'doc docx odt rtf pages epub mobi',
  markdown: 'md mdx markdown',
  sheet: 'xlsx xls ods numbers tsv',
  font: 'otf ttf woff woff2 ttc',
  disk: 'dmg iso vhd vhdx img',
  settings: 'ini cfg conf toml plist env',
};
const byExtension = new Map(
  Object.entries(formats).flatMap(([name, extensions]) =>
    extensions.split(' ').map((extension) => [extension, name] as const),
  ),
);
const documents = new Map([
  ['pdf', 'pdf'],
  ['zip', 'zip'],
  ['xmp', 'xmp'],
  ['csv', 'spreadsheet'],
  ['txt', 'text'],
]);

export function FileArtwork({ file }: { file: FileItem; thumbnail: boolean }) {
  if (file.icon === 'folder')
    return (
      <FolderIcon
        windows={file.windows ?? navigator.platform.startsWith('Win')}
        mark={file.folderMark ?? ''}
        name={file.folderMark === undefined ? '' : file.name}
      />
    );
  const ext = fileExtension(file.name, file.extension);
  const format = byExtension.get(ext);
  const kind = format ?? documents.get(ext) ?? 'document';
  const directory = format || kind === 'document' ? 'formats' : 'files';
  return (
    <span className={'file-art art-' + kind} aria-hidden="true">
      <img
        draggable={false}
        alt=""
        src={assets['../ui-assets/' + directory + '/' + kind + '.svg']}
      />
    </span>
  );
}

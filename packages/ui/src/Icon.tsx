import type { CSSProperties } from 'react';
const paths = {
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v10H3Z',
  search: 'm21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  close: 'm6 6 12 12M6 18 18 6',
  plus: 'M12 5v14M5 12h14',
  back: 'm14 6-6 6 6 6',
  forward: 'm10 6 6 6-6 6',
  up: 'm6 14 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  refresh: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  home: 'm3 10 9-7 9 7v11h-7v-7h-4v7H3Z',
  desktop: 'M3 4h18v13H3ZM8 21h8M12 17v4',
  document: 'M5 2h9l5 5v15H5ZM14 2v6h5M8 12h8M8 16h6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  image: 'M3 3h18v18H3Zm0 14 5-5 4 4 3-3 6 6M8 7h.01',
  music:
    'M9 18V5l11-2v13M9 7l11-2M9 18a3 2 0 1 1-3-2 3 2 0 0 1 3 2m11-2a3 2 0 1 1-3-2 3 2 0 0 1 3 2',
  video: 'M3 4h18v16H3ZM3 8h18M7 4v4M12 4v4M17 4v4m-7 4 5 3-5 3Z',
  drive: 'M5 4h14l3 11v5H2v-5ZM2 15h20M17 18h1',
  network: 'M9 3h6v6H9ZM3 16h6v5H3Zm12 0h6v5h-6ZM12 9v4M6 16v-3h12v3',
  storage: 'M12 3v9h9M9 3a9 9 0 1 0 12 12M15 3a9 9 0 0 1 6 6h-6Z',
  duplicate: 'M8 8h13v13H8ZM16 8V3H3v13h5',
  archive: 'M3 3h18v5H3Zm2 5v13h14V8M9 12h6',
  activity: 'M2 12h4l3-8 6 16 3-8h4',
  settings:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1Z',
  grid: 'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  details: 'M3 5h18M3 10h18M3 15h18M3 20h18M9 5v15',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01',
  columns: 'M3 3h18v18H3ZM9 3v18M15 3v18',
  gallery: 'M3 3h18v13H3ZM3 20h4m3 0h4m3 0h4',
  inspector: 'M3 3h18v18H3ZM15 3v18M18 7h.01M18 11h.01',
  sidebar: 'M3 3h18v18H3ZM9 3v18M6 7h.01M6 11h.01',
  sort: 'M4 6h12M4 12h9M4 18h6M19 6v13m-3-3 3 3 3-3',
  filter: 'M3 5h18M6 12h12M10 19h4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  camera: 'M3 7h4l2-3h6l2 3h4v14H3ZM12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  star: 'm12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  check: 'm5 12 4 4L19 6',
  info: 'M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  warning: 'm12 3 10 18H2ZM12 9v5M12 17h.01',
  app: 'M4 4h16v16H4ZM8 8h8v8H8Z',
  tag: 'm3 3 9 0 10 10-9 9L3 12ZM7 7h.01',
  lock: 'M5 10h14v11H5ZM8 10V6a4 4 0 0 1 8 0v4',
  eject: 'm12 4 8 11H4ZM4 19h16',
  compare: 'M3 4h7v16H3Zm11 0h7v16h-7',
  cloud: 'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13-1 5 5 0 1 1 0 11Z',
} as const;
export type IconName = keyof typeof paths;
export function Icon({
  name,
  className = '',
  style,
}: {
  name: IconName;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={`ui-icon ${className}`}
      style={style}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

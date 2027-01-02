import type { CSSProperties } from 'react';
const paths = {
  cpu: 'M5 5h14v14H5ZM9 9h6v6H9ZM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3M19 8h3m-3 4h3m-3 4h3',
  memory: 'M2 6h20v10H2ZM5 10v2m4-2v2m6-2v2m4-2v2M5 16v3m3-3v3m3-3v3m5-3v3m3-3v3',
  gauge: 'M3 18a10 10 0 1 1 18 0H3ZM12 14l5-6M7 12H5m7-5V5',
  calendarClock: 'M9 21H4V5h16v5M8 3v4m8-4v4M4 10h10m8 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-5-3v3l2 1',
  trendingUp: 'M3 18l7-7 4 4 7-9M15 6h6v6',
  gamepad:
    'M8 6h8c3 0 4 2 5 6l1 5c.5 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.5 1-4-2l1-5c1-4 2-6 5-6ZM6 11h4M8 9v4M15 12h.1M18 10h.1',
  code2: 'm7 6-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
  packageMinus: 'M12 22 3 17V7l9-5 9 5v6M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5M16 18h6',
  sliders:
    'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  layers: 'm2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  print: 'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6Z',
  heart: 'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z',
  menu: 'M3 5h18M3 12h18M3 19h18',
  split: 'M3 4h7v16H3zM14 4h7v16h-7z',
  linked: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  quickPreview:
    'M8 3H6a3 3 0 0 0-3 3v2m13-5h2a3 3 0 0 1 3 3v2M3 16v2a3 3 0 0 0 3 3h2m8 0h2a3 3 0 0 0 3-3v-2M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  inspect: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  analyze: 'M3 4v16h18M8 15V9m5 6V4m5 11v-4',
  operations: 'M4 15H2V3h10l3 3v3M7 9h9l4 4v8H7ZM15 9v5h5m-10 3h6',
  go: 'M3 12h17m-7-7 7 7-7 7',
  parent: 'M12 21V3m-7 7 7-7 7 7',
  terminal: 'm7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  briefcase: 'M3 7h18v13H3ZM8 7V4h8v3M3 12h18m-9-1v3',
  checklist: 'M8 5H4v16h16V5h-4M8 3h8v4H8ZM8 14l3 3 5-6',
  restore: 'M3 9h6V3m6 0v6h6m0 6h-6v6M9 21v-6H3',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v10H3Z',
  search: 'm21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  close: 'm6 6 12 12M6 18 18 6',
  rotateLeft: 'M4 10a8 8 0 1 1 2 8M4 4v6h6',
  rotateRight: 'M20 10a8 8 0 1 0-2 8M20 4v6h-6',
  minus: 'M5 12h14',
  collapse: 'M3 9h6V3m6 0v6h6m0 6h-6v6M9 21v-6H3',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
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
  battery: 'M3 7h17v10H3ZM22 10v4M6 10h8v4H6Z',
  thermal: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 9v9',
  gpu: 'M5 4h15v14H5ZM2 8h3M2 13h3M8 18v3M16 18v3M16 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  network: 'M9 3h6v6H9ZM3 16h6v5H3Zm12 0h6v5h-6ZM12 9v4M6 16v-3h12v3',
  storage: 'M12 3v9h9M9 3a9 9 0 1 0 12 12M15 3a9 9 0 0 1 6 6h-6Z',
  newFile: 'M5 2h9l5 5v15H5ZM14 2v5h5M9 15h6m-3-3v6',
  newFolder: 'M3 6h6l2 3h10v12H3ZM9 15h6m-3-3v6',
  clipboard: 'M8 5H4v16h16V5h-4M8 3h8v4H8ZM8 13h8M12 10v6',
  copy: 'M8 8h13v13H8ZM16 8V3H3v13h5',
  cut: 'M8 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm0 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM7 10l13 9M7 14l13-9',
  rename: 'M4 17v4h4L21 8l-4-4ZM14 7l4 4',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  delete: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 11l4 5m-4 0 4-5',
  stop: 'M5 5h14v14H5Z',
  pause: 'M8 5v14M16 5v14',
  play: 'm8 5 12 7-12 7Z',
  journal: 'M4 3h16v18H4ZM8 3v18M11 8h6m-6 4h6m-6 4h4',
  duplicate: 'M8 8h13v13H8ZM16 8V3H3v13h5M11 14h7m-3.5-3.5v7',
  archive: 'M3 3h18v5H3Zm2 5v13h14V8M9 12h6',
  activity: 'M2 12h4l3-8 6 16 3-8h4',
  settings:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1Z',
  compact: 'M3 5h18M3 10h18M3 15h18M3 20h18',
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
  swap: 'M3 7h17m-5-5 5 5-5 5M21 17H4m5 5-5-5 5-5',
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

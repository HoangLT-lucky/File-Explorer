import { chartItems, treemap, storageColor, type WeightedItem } from './storage-geometry';
import { formatBytes } from '../features/file-format';
export function StorageTreemap({
  children,
  total,
  open,
}: {
  children: WeightedItem[];
  total: number;
  open: (id: number) => void;
}) {
  const tiles = treemap(chartItems(children, total, 64));
  return (
    <svg className="usage-treemap" viewBox="0 0 600 360" aria-label="Directory storage treemap">
      {tiles.map((tile) => (
        <g
          key={tile.id ?? 'remainder'}
          role={tile.id === null ? 'img' : 'button'}
          tabIndex={tile.id === null ? undefined : 0}
          aria-label={`${tile.id === null ? '' : 'Open '}${tile.name}: ${formatBytes(String(tile.bytes))}`}
          onClick={() => {
            if (tile.id !== null) open(tile.id);
          }}
          onKeyDown={(e) => {
            if (tile.id !== null && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              open(tile.id);
            }
          }}
        >
          <rect
            x={tile.x}
            y={tile.y}
            width={tile.width}
            height={tile.height}
            fill={
              tile.id === null
                ? 'var(--separator)'
                : storageColor(children.findIndex((child) => child.id === tile.id))
            }
          />
          <title>
            {tile.name} · {formatBytes(String(tile.bytes))}
          </title>
          {tile.width > 90 && tile.height > 50 && (
            <text
              className={tile.id === null ? 'usage-treemap-remainder' : undefined}
              x={tile.x + 10}
              y={tile.y + 24}
            >
              {tile.name.length > Math.floor(tile.width / 8)
                ? tile.name.slice(0, Math.floor(tile.width / 8) - 2) + '…'
                : tile.name}
              <tspan x={tile.x + 10} dy="20">
                {formatBytes(String(tile.bytes))}
              </tspan>
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

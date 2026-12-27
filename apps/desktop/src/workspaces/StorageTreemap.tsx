import { chartItems, treemap, storageColor, type WeightedItem } from './storage-geometry';
import { formatBytes } from '../features/file-format';
export function StorageTreemap({
  children,
  total,
  open,
  highlight,
  largeLabels,
}: {
  children: WeightedItem[];
  total: number;
  open: (id: number) => void;
  largeLabels: boolean;
  highlight: (id: number) => React.SVGProps<SVGGElement>;
}) {
  const tiles = treemap(chartItems(children, total, 64));
  return (
    <svg className="usage-treemap" viewBox="0 0 600 360" aria-label="Directory storage treemap">
      {tiles.map((tile) => (
        <g
          {...(tile.id === null ? {} : highlight(tile.id))}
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
          {tile.width > (largeLabels ? 118 : 90) && tile.height > (largeLabels ? 68 : 50) && (
            <svg
              x={tile.x}
              y={tile.y}
              width={tile.width}
              height={tile.height}
              overflow="hidden"
              pointerEvents="none"
              aria-hidden="true"
            >
              <text
                className={tile.id === null ? 'usage-treemap-remainder' : undefined}
                x="10"
                y={largeLabels ? 29 : 24}
              >
                {tile.id === null && largeLabels
                  ? 'Other'
                  : tile.name.length > Math.floor(tile.width / (largeLabels ? 13 : 8))
                    ? tile.name.slice(0, Math.floor(tile.width / (largeLabels ? 13 : 8)) - 2) + '…'
                    : tile.name}
                <tspan x="10" dy={largeLabels ? 26 : 20}>
                  {formatBytes(String(tile.bytes))}
                </tspan>
              </text>
            </svg>
          )}
        </g>
      ))}
    </svg>
  );
}

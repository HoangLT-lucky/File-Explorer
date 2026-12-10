export function PanelHandle({
  label,
  width,
  min,
  max,
  reverse = false,
  change,
}: {
  label: string;
  width: number;
  min: number;
  max: number;
  reverse?: boolean;
  change: (value: number) => void;
}) {
  const clamp = (n: number) => Math.round(Math.max(min, Math.min(max, n)));
  return (
    <div
      className="resize-handle"
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          change(clamp(width + (e.key === 'ArrowRight' ? 10 : -10) * (reverse ? -1 : 1)));
        }
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.dataset.start = `${e.clientX},${width}`;
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const [x, initial] = e.currentTarget.dataset.start!.split(',').map(Number);
        change(clamp(initial! + (e.clientX - x!) * (reverse ? -1 : 1)));
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
      }}
    />
  );
}

import type { Info } from './images';

export type Camera = { zoom: number | null; x: number; y: number; turn: number };
export const fit: Camera = { zoom: null, x: 0.5, y: 0.5, turn: 0 };
export type Size = { width: number; height: number; dpr: number };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// Pan uses fractions of the displayed image so different sensor sizes can track together.
export function layout(info: Info, view: Size, camera: Camera) {
  const { width: w, height: h, orientation: o } = info;
  const flip = [2, 4, 5, 7].includes(o) ? -1 : 1;
  const turn = (([0, 0, 0, 2, 2, 3, 1, 1, 3][o] ?? 0) + camera.turn + 4) % 4;
  const rotated = turn % 2 === 1;
  const width = rotated ? h : w,
    height = rotated ? w : h;
  const scale =
    camera.zoom === null
      ? Math.min(view.width / width, view.height / height)
      : camera.zoom / view.dpr;
  const bounded = (x: number, y: number, z = scale) => {
    const mx = Math.min(0.5, view.width / (2 * width * z)),
      my = Math.min(0.5, view.height / (2 * height * z));
    return { x: clamp(x, mx, 1 - mx), y: clamp(y, my, 1 - my) };
  };
  const { x, y } = bounded(camera.x, camera.y);
  const dx = (0.5 - x) * width * scale,
    dy = (0.5 - y) * height * scale;
  const transform =
    'translate(-50%,-50%) translate(' +
    dx +
    'px,' +
    dy +
    'px) rotate(' +
    turn * 90 +
    'deg) scale(' +
    flip * scale +
    ',' +
    scale +
    ')';
  const pan = (dx: number, dy: number): Camera => ({
    ...camera,
    ...bounded(x - dx / (width * scale), y - dy / (height * scale)),
  });
  const zoom = (factor: number, px = 0, py = 0): Camera => {
    const next = clamp(scale * factor * view.dpr, 0.001, 32);
    const delta = 1 / scale - view.dpr / next;
    return {
      ...camera,
      zoom: next,
      ...bounded(x + (px * delta) / width, y + (py * delta) / height, next / view.dpr),
    };
  };
  // Invert the EXIF + manual rotation to find the visible storage-order tiles.
  const [u, v] = [
    [x, y],
    [y, 1 - x],
    [1 - x, 1 - y],
    [1 - y, x],
  ][turn]!;
  const cx = (flip < 0 ? 1 - u! : u!) * w,
    cy = v! * h;
  const rx = (rotated ? view.height : view.width) / (2 * scale),
    ry = (rotated ? view.width : view.height) / (2 * scale);
  const tiles: Tile[] = [];
  const density = scale * view.dpr;
  if (Math.max(w, h) > 1536 && Math.max(w, h) * density > 1536) {
    let sample = 1;
    while (sample < 64 && sample * 2 * density <= 1) sample *= 2;
    for (; ; sample *= 2) {
      const span = 1024 * sample;
      const x0 = Math.floor(Math.max(0, cx - rx) / span),
        y0 = Math.floor(Math.max(0, cy - ry) / span);
      const x1 = Math.ceil(Math.min(w, cx + rx) / span),
        y1 = Math.ceil(Math.min(h, cy + ry) / span);
      if ((x1 - x0) * (y1 - y0) > (density >= 1 ? 24 : 12) && sample < 64) continue;
      for (let j = y0; j < y1; j++)
        for (let i = x0; i < x1; i++) {
          tiles.push({
            x: i,
            y: j,
            sample,
            left: i * span,
            top: j * span,
            width: Math.min(span, w - i * span),
            height: Math.min(span, h - j * span),
          });
        }
      const distance = (t: Tile) =>
        Math.hypot(cx - t.left - t.width / 2, cy - t.top - t.height / 2);
      tiles.sort((a, b) => distance(a) - distance(b));
      break;
    }
  }
  return { transform, pan, zoom, tiles, percent: density * 100 };
}

export type Tile = {
  x: number;
  y: number;
  sample: number;
  left: number;
  top: number;
  width: number;
  height: number;
};

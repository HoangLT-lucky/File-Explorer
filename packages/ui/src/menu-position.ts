export function menuPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  anchorTop = y,
) {
  const edge = 8;
  const bottomAnchor = Math.max(edge, Math.min(y, viewportHeight - edge));
  const topAnchor = Math.max(edge, Math.min(anchorTop, viewportHeight - edge));
  const below = Math.max(0, viewportHeight - bottomAnchor - edge);
  const above = Math.max(0, topAnchor - edge);
  const flip = height > below && above > below;
  const maxHeight = Math.max(0, Math.min(400, viewportHeight * 0.8, flip ? above : below));
  return {
    left: Math.max(edge, Math.min(x, viewportWidth - width - edge)),
    top: Math.max(
      edge,
      Math.min(
        viewportHeight - edge,
        flip ? topAnchor - Math.min(height, maxHeight) : bottomAnchor,
      ),
    ),
    maxHeight,
  };
}

export interface PopupAnchor {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// Viewport coordinates, independent of split-pane clipping and native window material.
export function popupPosition(
  anchor: PopupAnchor,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
) {
  const edge = 8;
  const gap = 6;
  const below = Math.max(0, viewportHeight - anchor.bottom - gap - edge);
  const above = Math.max(0, anchor.top - gap - edge);
  const flip = height > below && above > below;
  const maxHeight = Math.max(0, Math.min(viewportHeight - edge * 2, flip ? above : below));
  const visibleHeight = Math.min(height, maxHeight);
  return {
    left: Math.max(edge, Math.min(anchor.right - width, viewportWidth - width - edge)),
    top: Math.max(edge, flip ? anchor.top - gap - visibleHeight : anchor.bottom + gap),
    maxHeight,
  };
}

export function positionPopover(popup: HTMLElement, anchor: PopupAnchor) {
  popup.style.maxHeight = '';
  const rect = popup.getBoundingClientRect();
  const position = popupPosition(anchor, rect.width, rect.height, innerWidth, innerHeight);
  popup.style.left = position.left + 'px';
  popup.style.top = position.top + 'px';
  popup.style.maxHeight = position.maxHeight + 'px';
}

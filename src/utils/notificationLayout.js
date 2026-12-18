// Screen coordinates, independent of where the bell is in the navigation grid.
export function notificationPanelPosition(anchor, size, viewport, gap = 8, margin = 12) {
  const minX = viewport.left + margin;
  const minY = viewport.top + margin;
  const maxX = Math.max(minX, viewport.left + viewport.width - margin - size.width);
  const maxY = Math.max(minY, viewport.top + viewport.height - margin - size.height);
  const desiredX = anchor.right - size.width;
  const below = anchor.bottom + gap;
  const above = anchor.top - gap - size.height;
  const preferredY = below <= maxY ? below : above >= minY ? above : below;
  return {
    left: Math.min(maxX, Math.max(minX, desiredX)),
    top: Math.min(maxY, Math.max(minY, preferredY)),
  };
}

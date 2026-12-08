export interface Viewport {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** 把 1600×900 的世界等比放进任意视口，居中留黑边 */
export function computeViewport(
  worldWidth: number,
  worldHeight: number,
  viewWidth: number,
  viewHeight: number,
): Viewport {
  if (worldWidth <= 0 || worldHeight <= 0) {
    throw new Error("世界尺寸必须大于 0");
  }
  const scale = Math.min(viewWidth / worldWidth, viewHeight / worldHeight);
  return {
    scale,
    offsetX: (viewWidth - worldWidth * scale) / 2,
    offsetY: (viewHeight - worldHeight * scale) / 2,
  };
}

export function screenToWorldPoint(
  x: number,
  y: number,
  viewport: Viewport,
): { x: number; y: number } {
  return {
    x: (x - viewport.offsetX) / viewport.scale,
    y: (y - viewport.offsetY) / viewport.scale,
  };
}

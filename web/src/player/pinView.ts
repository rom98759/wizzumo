/** The phone's pin pad: a fixed crosshair in the middle of a frame, the board slides and zooms under it. */
export type PinView = { center: { x: number; y: number }; zoom: number };

export const ZOOM_MAX = 8;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const startView = (): PinView => ({ center: { x: 0.5, y: 0.5 }, zoom: 1 });

/** Where the board sits in the frame (px): at zoom 1 it fits the frame, the point `center` is under the crosshair. */
export function boardBox(v: PinView, ratio: number, frameW: number, frameH: number) {
  const fit = Math.min(frameW, frameH * ratio);
  const width = fit * v.zoom;
  const height = width / ratio;
  return { width, height, left: frameW / 2 - v.center.x * width, top: frameH / 2 - v.center.y * height };
}

/** The board moved by (dx, dy) px: the crosshair now points at another spot, kept on the board. */
export function panBy(v: PinView, dx: number, dy: number, boardW: number, boardH: number): PinView {
  return { ...v, center: { x: clamp(v.center.x - dx / boardW, 0, 1), y: clamp(v.center.y - dy / boardH, 0, 1) } };
}

export const zoomBy = (v: PinView, factor: number): PinView => ({ ...v, zoom: clamp(v.zoom * factor, 1, ZOOM_MAX) });

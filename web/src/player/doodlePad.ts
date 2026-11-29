import { MAX_DOODLE_CHARS, MAX_DOODLE_STROKES, fitDoodle, type DoodleStroke } from '../../../shared/doodle.ts';

export type Pt = [number, number];
export type Stroke = DoodleStroke;

/** Below this distance (in pad widths) a move is finger tremble, not drawing. */
const MIN_STEP = 0.012;

export function toPoint(rect: { left: number; top: number; width: number; height: number }, x: number, y: number): Pt {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return [clamp((x - rect.left) / rect.width), clamp((y - rect.top) / rect.height)];
}

export function appendPoint(stroke: Stroke, p: Pt): Stroke {
  const last = stroke.pts[stroke.pts.length - 1];
  if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < MIN_STEP) return stroke;
  return { c: stroke.c, pts: [...stroke.pts, p] };
}

/** Share of the size budget the drawing takes, 0..1; 1 also when it would not fit at all. */
export function inkUsed(strokes: Stroke[]): number {
  if (!strokes.length) return 0;
  const packed = fitDoodle(strokes);
  return packed ? Math.min(1, packed.length / MAX_DOODLE_CHARS) : 1;
}

export const canStartStroke = (strokes: Stroke[]): boolean => strokes.length < MAX_DOODLE_STROKES;

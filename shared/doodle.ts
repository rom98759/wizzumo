/**
 * A finger drawing used as an avatar, packed in one short string so it travels in the same `avatar`
 * field as an emoji: `~` then strokes joined by `|`; a stroke is one palette character followed by
 * x/y pairs on a 64 × 64 grid, one character per coordinate (base64url alphabet).
 */
export const DOODLE_GRID = 64;
export const MAX_DOODLE_CHARS = 600;
export const MAX_DOODLE_STROKES = 12;
export const DOODLE_COLORS = ['#26262b', '#d9472b', '#d99a1f', '#4f8a3c', '#3f6fb5', '#8a3a6e'] as const;
/** Stroke widths on the 64-cell grid; the width index rides in the colour character (`colour + 6 × width`), so older drawings read as the first width. */
export const DOODLE_WIDTHS = [4.5, 2.5, 8] as const;
/** The drawing always sits on this paper, so any ink stays readable whatever the player's colour. */
export const DOODLE_PAPER = '#fffdf8';

export type DoodleStroke = { c: number; w?: number | undefined; pts: [number, number][] };
export type Doodle = DoodleStroke[];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const MAX_POINTS = 150;

const at = (ch: string | undefined): number => (ch === undefined ? -1 : ALPHABET.indexOf(ch));

export function parseDoodle(s: unknown): Doodle | null {
  if (typeof s !== 'string' || s.length < 4 || s.length > MAX_DOODLE_CHARS || s[0] !== '~') return null;
  const strokes = s.slice(1).split('|');
  if (strokes.length > MAX_DOODLE_STROKES) return null;
  const out: Doodle = [];
  for (const raw of strokes) {
    const code = at(raw[0]);
    const c = code % DOODLE_COLORS.length;
    const w = Math.floor(code / DOODLE_COLORS.length);
    const body = raw.slice(1);
    if (code < 0 || w >= DOODLE_WIDTHS.length || body.length < 2 || body.length % 2 || body.length > MAX_POINTS * 2) return null;
    const pts: [number, number][] = [];
    for (let i = 0; i < body.length; i += 2) {
      const x = at(body[i]);
      const y = at(body[i + 1]);
      if (x < 0 || y < 0) return null;
      pts.push([x, y]);
    }
    out.push({ c, w, pts });
  }
  return out;
}

export const isDoodle = (s: unknown): boolean => parseDoodle(s) !== null;

export function encodeDoodle(d: Doodle): string {
  return '~' + d.map((st) => ALPHABET[st.c + DOODLE_COLORS.length * (st.w ?? 0)]! + st.pts.map(([x, y]) => ALPHABET[x]! + ALPHABET[y]!).join('')).join('|');
}

/** SVG path data per stroke (viewBox 0 0 64 64, round caps); a single point becomes a dot. */
export function doodlePaths(d: Doodle): { color: string; width: number; d: string }[] {
  return d.map((st) => ({
    color: DOODLE_COLORS[st.c]!,
    width: DOODLE_WIDTHS[st.w ?? 0]!,
    d: st.pts.length === 1 ? `M${st.pts[0]![0]} ${st.pts[0]![1]}h0` : st.pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(''),
  }));
}

/** Ramer–Douglas–Peucker on grid points. */
function simplify(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0]!;
  const [bx, by] = pts[pts.length - 1]!;
  const len = Math.hypot(bx - ax, by - ay);
  let far = -1;
  let worst = tol;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i]!;
    const dist = len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
    if (dist > worst) {
      worst = dist;
      far = i;
    }
  }
  if (far < 0) return [pts[0]!, pts[pts.length - 1]!];
  return [...simplify(pts.slice(0, far + 1), tol).slice(0, -1), ...simplify(pts.slice(far), tol)];
}

/**
 * Turns raw strokes (points in 0..1, colour index) into a valid doodle string: snaps to the grid,
 * drops repeats, and simplifies harder until it fits the size limit. Null when nothing was drawn
 * or it can't be made to fit.
 */
export function fitDoodle(strokes: { c: number; w?: number | undefined; pts: [number, number][] }[]): string | null {
  const snap = (v: number) => Math.min(DOODLE_GRID - 1, Math.max(0, Math.round(v * (DOODLE_GRID - 1))));
  const grid: Doodle = [];
  for (const st of strokes) {
    const pts: [number, number][] = [];
    for (const [x, y] of st.pts) {
      const p: [number, number] = [snap(x), snap(y)];
      const last = pts[pts.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
    }
    if (pts.length) grid.push({ c: st.c, w: st.w ?? 0, pts });
  }
  if (!grid.length || grid.length > MAX_DOODLE_STROKES) return null;
  for (const tol of [0.5, 0.8, 1.2, 1.8, 2.6, 4]) {
    const s = encodeDoodle(grid.map((st) => ({ c: st.c, w: st.w ?? 0, pts: simplify(st.pts, tol).slice(0, MAX_POINTS) })));
    if (s.length <= MAX_DOODLE_CHARS) return s;
  }
  return null;
}

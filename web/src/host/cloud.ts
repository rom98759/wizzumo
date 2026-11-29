/** Layout units: the cloud is laid out 1000 wide, then drawn in % and container units at any size. */
export const CLOUD_W = 1000;

export type CloudWordIn = { text: string; count: number };
/** Centre (x, y), box (w, h) and font size, in layout units. */
export type CloudWordOut = CloudWordIn & { x: number; y: number; w: number; h: number; size: number; rank: number };

const MAX_SIZE = 150;
const MIN_SIZE = 30;
const GAP = 8;
const LINE = 1.05;
const SPIRAL_STEP = 0.18;
/** spiral radius gained per radian, and the longest arc between two tries */
const SPIRAL_GROWTH = 2.2;
const SPIRAL_ARC = 6;
const SHRINK = 0.85;
const TRIES = 10;

/**
 * Places words around the centre, most cited first and biggest, on a spiral stretched to the box's shape:
 * each word takes the first spot where it fits inside the box and touches no other. If some word finds
 * no spot, every size shrinks a little and the layout starts again.
 * `measure(text, size)` is the text's width at that font size.
 */
export function layoutCloud(words: readonly CloudWordIn[], aspect: number, measure: (text: string, size: number) => number): CloudWordOut[] {
  if (words.length === 0) return [];
  const W = CLOUD_W;
  const H = W / aspect;
  const top = Math.max(...words.map((w) => w.count));
  let scale = 1;
  for (let attempt = 0; attempt < TRIES; attempt++, scale *= SHRINK) {
    const placed = tryLayout(words, W, H, top, scale, measure);
    if (placed) return placed;
  }
  // tiny screens: keep what fits rather than nothing
  return tryLayout(words, W, H, top, scale, measure, true) ?? [];
}

function tryLayout(words: readonly CloudWordIn[], W: number, H: number, top: number, scale: number, measure: (t: string, s: number) => number, partial = false): CloudWordOut[] | null {
  const out: CloudWordOut[] = [];
  const maxSize = Math.min(MAX_SIZE, H * 0.3) * scale;
  const minSize = Math.min(MIN_SIZE, maxSize) * Math.max(scale, 0.5);
  for (const [rank, word] of words.entries()) {
    const size = minSize + (maxSize - minSize) * Math.sqrt(word.count / top);
    const w = measure(word.text, size) + GAP;
    const h = size * LINE + GAP;
    const spot = findSpot(out, w, h, W, H);
    if (!spot) {
      if (partial) continue;
      return null;
    }
    out.push({ ...word, x: spot.x, y: spot.y, w, h, size, rank });
  }
  return out;
}

function findSpot(placed: CloudWordOut[], w: number, h: number, W: number, H: number): { x: number; y: number } | null {
  const cx = W / 2;
  const cy = H / 2;
  const stretch = W / H;
  const reach = Math.hypot(W, H);
  // the step shrinks as the spiral widens, so the gap between two tries stays a few units everywhere
  for (let t = 0, r = 0; r < reach; t += Math.min(SPIRAL_STEP, SPIRAL_ARC / Math.max(r, 1)), r = SPIRAL_GROWTH * t) {
    const x = cx + r * Math.cos(t) * stretch;
    const y = cy + r * Math.sin(t);
    if (x - w / 2 < 0 || x + w / 2 > W || y - h / 2 < 0 || y + h / 2 > H) continue;
    if (placed.every((p) => Math.abs(p.x - x) * 2 >= p.w + w || Math.abs(p.y - y) * 2 >= p.h + h)) return { x, y };
  }
  return null;
}

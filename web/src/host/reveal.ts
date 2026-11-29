// Also loaded by node tests, where there is no DOM.
const g = globalThis as { matchMedia?: (q: string) => { matches: boolean } };
const reduced = () => !!g.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const revealDelayMs = (): number => (reduced() ? 0 : 1200);

/** Pins drop farthest first over this fixed time, so a phone knows when the TV is done without counting them. */
export const PIN_DROP_MS = 3000;
export const pinStepMs = (count: number): number => (count > 0 ? PIN_DROP_MS / count : 0);
/** When the TV shows the answer: after the suspense, and for a pin after the last pin has dropped. */
export const revealDelayFor = (type: string): number => revealDelayMs() + (type === 'pin' && !reduced() ? PIN_DROP_MS : 0);

export function sliderPercent(v: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));
}

/** Word-cloud level 0–5 per answer, relative to the most given one; any answer given at least once shows. */
export function cloudSizes(answers: { count: number }[]): number[] {
  const top = Math.max(0, ...answers.map((a) => a.count));
  return answers.map((a) => (a.count <= 0 || top === 0 ? 0 : Math.max(1, Math.round((a.count / top) * 5))));
}

/**
 * Row of each guess on the slider ruler (0 = on the line): a guess closer than `gap` percent to one
 * already placed goes one row up, so 30 players around the same value stay readable. Rows are capped.
 */
export function rulerRows(percents: number[], gap: number, maxRows = 6): number[] {
  const order = percents.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  const lastInRow: number[] = [];
  const rows = new Array<number>(percents.length).fill(0);
  for (const { p, i } of order) {
    let row = lastInRow.findIndex((x) => p - x >= gap);
    if (row === -1) row = lastInRow.length < maxRows ? lastInRow.length : lastInRow.indexOf(Math.min(...lastInRow));
    lastInRow[row] = p;
    rows[i] = row;
  }
  return rows;
}

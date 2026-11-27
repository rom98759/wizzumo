// Also loaded by node tests, where there is no DOM.
const g = globalThis as { matchMedia?: (q: string) => { matches: boolean } };
export const revealDelayMs = (): number => (g.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 1200);

export function sliderPercent(v: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));
}

/** Word-cloud level 0–5 per answer, relative to the most given one; any answer given at least once shows. */
export function cloudSizes(answers: { count: number }[]): number[] {
  const top = Math.max(0, ...answers.map((a) => a.count));
  return answers.map((a) => (a.count <= 0 || top === 0 ? 0 : Math.max(1, Math.round((a.count / top) * 5))));
}

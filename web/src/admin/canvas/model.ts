/** Scale that fits a w×h frame inside the available box without distorting it. */
export const fitScale = (boxW: number, boxH: number, w: number, h: number): number => Math.max(0, Math.min(boxW / w, boxH / h));

export const listSet = (values: string[], i: number, v: string): string[] => values.map((x, j) => (j === i ? v : x));
export const listAdd = (values: string[]): string[] => [...values, ''];

/** Correct indices follow their answer when an earlier answer is removed. */
export function listRemove(values: string[], correct: number[], i: number): { values: string[]; correct: number[] } {
  return {
    values: values.filter((_, j) => j !== i),
    correct: correct.filter((c) => c !== i).map((c) => (c > i ? c - 1 : c)),
  };
}

export function listMove(values: string[], i: number, dir: -1 | 1): string[] {
  const j = i + dir;
  if (j < 0 || j >= values.length) return values;
  const next = [...values];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

export const toggleCorrect = (correct: number[], i: number): number[] =>
  correct.includes(i) ? correct.filter((c) => c !== i) : [...correct, i].sort((a, b) => a - b);

export type Panels = { slides: boolean; settings: boolean };
export const PANELS_KEY = 'kl:editor:panels';

export function readPanels(raw: string | null): Panels {
  try {
    const v = JSON.parse(raw ?? 'null') as Partial<Panels> | null;
    if (v && typeof v.slides === 'boolean' && typeof v.settings === 'boolean') return { slides: v.slides, settings: v.settings };
  } catch {
    // fall through
  }
  return { slides: true, settings: true };
}

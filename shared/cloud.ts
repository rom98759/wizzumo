import { answerKey } from './text.ts';

/** Most words a cloud shows: past that, single mentions only make it noisy. */
const CLOUD_MAX = 60;

export type CloudWord = { text: string; count: number };

/**
 * Words from every player, grouped when they are the same word typed differently (case, accents, spaces),
 * shown under their most common spelling, most cited first.
 */
export function groupWords(answers: readonly (readonly string[])[]): CloudWord[] {
  const groups = new Map<string, { count: number; spellings: Map<string, number> }>();
  for (const words of answers) {
    for (const raw of words) {
      const text = raw.trim();
      const key = answerKey(text);
      if (!key) continue;
      const g = groups.get(key) ?? { count: 0, spellings: new Map<string, number>() };
      g.count += 1;
      g.spellings.set(text, (g.spellings.get(text) ?? 0) + 1);
      groups.set(key, g);
    }
  }
  // equal counts keep the spelling seen first (the sort is stable, the map keeps arrival order)
  const spelling = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])[0]![0];
  return [...groups.values()]
    .map((g) => ({ text: spelling(g.spellings), count: g.count }))
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, 'fr'))
    .slice(0, CLOUD_MAX);
}

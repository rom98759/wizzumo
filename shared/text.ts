/** Loose comparison key for typed answers: accents, case, punctuation and extra spaces are ignored. */
export function normalizeText(s: string): string {
  return s
    .replace(/[œŒ]/g, 'oe')
    .replace(/[æÆ]/g, 'ae')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * What two typed answers are compared on: the normalized text without spaces ("Coca-Cola" =
 * "cocacola"). Answers made only of emoji or symbols have no letters left, so they are compared
 * as typed, spaces aside.
 */
export function answerKey(s: string): string {
  const key = normalizeText(s).replace(/ /g, '');
  return key || s.normalize('NFC').replace(/\s+/g, '');
}

/** Typos forgiven: none under 5 characters or when there is a digit (years, numbers), 1 up to 8, then 2. */
export function allowedTypos(key: string): number {
  if (key.length < 5 || /\p{N}/u.test(key)) return 0;
  return key.length <= 8 ? 1 : 2;
}

/** Edit distance (insert, delete, replace), stopping early once it goes over `max`. */
export function withinEdits(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  if (max === 0) return a === b;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return false;
    prev = row;
  }
  return prev[b.length]! <= max;
}

/** A typed answer matches an accepted one, with the typo tolerance above. */
export function answerMatches(given: string, accepted: string): boolean {
  const g = answerKey(given);
  const a = answerKey(accepted);
  if (!g || !a) return false;
  return withinEdits(g, a, allowedTypos(a));
}

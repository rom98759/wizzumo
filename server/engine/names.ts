const segmenter = new Intl.Segmenter();

export function graphemes(s: string): string[] {
  return Array.from(segmenter.segment(s), (x) => x.segment);
}

function truncate(s: string, max: number): string {
  return graphemes(s).slice(0, max).join('').trim();
}

/**
 * Trims, collapses whitespace, caps at `max` graphemes (an emoji counts as one) and makes the
 * name unique among `taken` (case-insensitive) with a " 2", " 3"… suffix.
 */
export function sanitizeName(raw: unknown, taken: string[], max = 20): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\p{Cc}/gu, '').replace(/\s+/g, ' ').trim();
  const name = truncate(clean, max);
  if (!name) return null;
  const used = new Set(taken.map((t) => t.toLocaleLowerCase()));
  if (!used.has(name.toLocaleLowerCase())) return name;
  for (let i = 2; ; i++) {
    const suffix = ` ${i}`;
    const candidate = truncate(name, max - suffix.length) + suffix;
    if (!used.has(candidate.toLocaleLowerCase())) return candidate;
  }
}

export const DEFAULT_AVATAR = '🙂';
export const DEFAULT_COLOR = '#7c3aed';

export function sanitizeAvatar(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_AVATAR;
  const first = graphemes(raw.trim())[0];
  return first && /\p{Extended_Pictographic}/u.test(first) ? first : DEFAULT_AVATAR;
}

export function sanitizeColor(raw: unknown): string {
  return typeof raw === 'string' && /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : DEFAULT_COLOR;
}

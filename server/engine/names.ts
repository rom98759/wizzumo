import { isDoodle } from '../../shared/doodle.ts';
import { isDressed } from '../../shared/dressed.ts';

const segmenter = new Intl.Segmenter();

export function graphemes(s: string): string[] {
  return Array.from(segmenter.segment(s), (x) => x.segment);
}

function truncate(s: string, max: number): string {
  return graphemes(s).slice(0, max).join('').trim();
}

/** Like truncate, but drops whole words (split on spaces and hyphens) when it can, for a readable name. */
function truncateWords(s: string, max: number): string {
  const all = graphemes(s);
  if (all.length <= max) return s;
  const cut = all.slice(0, max).join('');
  if (/[\s-]/.test(all[max] ?? '')) return cut.trim();
  const at = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('-'));
  return (at > 0 ? cut.slice(0, at) : cut).trim();
}

// Zero-width and bidi-control characters (but not the zero-width joiner that glues emoji together).
// Also fillers that draw nothing (Hangul fillers, blank braille), which would make an invisible name.
const INVISIBLE = /[\u00AD\u115F\u1160\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\u2800\u3164\uFEFF\uFFA0]/g;

/**
 * Trims, collapses whitespace, caps at `max` graphemes (an emoji counts as one) and makes the
 * name unique among `taken` (case-insensitive) with a " 2", " 3"… suffix.
 */
export function sanitizeName(raw: unknown, taken: string[], max = 20): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\p{Cc}/gu, '').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  const name = truncate(clean, max);
  if (!name) return null;
  const used = new Set(taken.map((t) => t.toLocaleLowerCase()));
  if (!used.has(name.toLocaleLowerCase())) return name;
  for (let i = 2; ; i++) {
    const suffix = ` ${i}`;
    const candidate = truncateWords(name, max - suffix.length) + suffix;
    if (!used.has(candidate.toLocaleLowerCase())) return candidate;
  }
}

export const DEFAULT_AVATAR = '🙂';
export const DEFAULT_COLOR = '#7c3aed';

/** An emoji (its first grapheme), a dressed-up animal or a finger drawing; null for anything else. */
export function validAvatar(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (isDoodle(raw) || isDressed(raw)) return raw;
  const first = graphemes(raw.trim())[0];
  return first && /\p{Extended_Pictographic}/u.test(first) ? first : null;
}

export const sanitizeAvatar = (raw: unknown): string => validAvatar(raw) ?? DEFAULT_AVATAR;

export function sanitizeColor(raw: unknown): string {
  return typeof raw === 'string' && /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : DEFAULT_COLOR;
}

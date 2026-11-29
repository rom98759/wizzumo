export const THEME_IDS = ['neutre', 'plateau', 'kermesse', 'copie', 'stickers', 'entreprise', 'tableau', 'trousse', 'noel', 'anniversaire', 'nouvelan', 'halloween', 'boite', 'arcade'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME: ThemeId = 'neutre';

// Ids used before the redesign: quizzes saved with them must stay readable.
const LEGACY: Record<string, ThemeId> = { classic: 'neutre', neon: 'neutre', sombre: 'neutre' };

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && (THEME_IDS as readonly string[]).includes(v);
}

export function normalizeThemeId(v: unknown): ThemeId | null {
  if (isThemeId(v)) return v;
  return typeof v === 'string' ? (LEGACY[v] ?? null) : null;
}

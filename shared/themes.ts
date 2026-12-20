export const THEME_IDS = ['classique', 'pastel', 'stade', 'riso', 'sobre', 'copie', 'tableau', 'trousse', 'noel', 'anniversaire', 'surprise', 'nouvelan', 'halloween', 'disco', 'arcade', 'pixel'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME: ThemeId = 'classique';

// Ids used before the redesigns: quizzes saved with them must stay readable.
const LEGACY: Record<string, ThemeId> = {
  classic: 'classique', neon: 'classique', sombre: 'classique',
  neutre: 'classique', kermesse: 'classique', plateau: 'stade', stickers: 'riso', entreprise: 'sobre', boite: 'disco',
};

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && (THEME_IDS as readonly string[]).includes(v);
}

export function normalizeThemeId(v: unknown): ThemeId | null {
  if (isThemeId(v)) return v;
  return typeof v === 'string' ? (LEGACY[v] ?? null) : null;
}

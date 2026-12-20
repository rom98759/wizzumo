import type { ThemeId } from '../../../shared/themes.ts';

/** Answer tile treatments shared by the themes (ui/themes/kit.css): a theme picks one per palette. */
export const KITS = ['plein', 'galet', 'bloc', 'encre', 'cadre', 'etiquette', 'ruban', 'goutte', 'pixel'] as const;
export type Kit = (typeof KITS)[number];

// [light, dark]
const THEME_KITS: Record<ThemeId, readonly [Kit, Kit]> = {
  classique: ['plein', 'plein'],
  pastel: ['galet', 'galet'],
  stade: ['bloc', 'bloc'],
  riso: ['encre', 'encre'],
  sobre: ['plein', 'plein'],
  copie: ['cadre', 'cadre'],
  tableau: ['cadre', 'cadre'],
  trousse: ['encre', 'encre'],
  // light and dark are two different Christmases: gift tags on red, presents on fir green
  noel: ['etiquette', 'ruban'],
  anniversaire: ['galet', 'galet'],
  surprise: ['encre', 'encre'],
  nouvelan: ['etiquette', 'etiquette'],
  halloween: ['goutte', 'goutte'],
  disco: ['plein', 'plein'],
  arcade: ['bloc', 'bloc'],
  pixel: ['pixel', 'pixel'],
};

export const kitOf = (theme: ThemeId, dark: boolean): Kit => THEME_KITS[theme][dark ? 1 : 0];

/** The attributes that dress an element (page or preview) in a quiz theme. */
export function themeAttrs(theme: ThemeId, dark: boolean): { 'data-theme': string; 'data-dark': string | undefined; 'data-kit': Kit } {
  return { 'data-theme': theme, 'data-dark': dark ? '' : undefined, 'data-kit': kitOf(theme, dark) };
}

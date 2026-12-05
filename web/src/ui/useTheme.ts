import { useEffect, useState } from 'react';
import type { ThemeId } from '../../../shared/themes.ts';

// One lazy chunk per theme: its fonts never reach a phone playing a neutral quiz.
const LOADERS: Record<Exclude<ThemeId, 'neutre'>, () => Promise<unknown>> = {
  plateau: () => import('./themes/plateau.css'),
  kermesse: () => import('./themes/kermesse.css'),
  copie: () => import('./themes/copie.css'),
  stickers: () => import('./themes/stickers.css'),
  entreprise: () => import('./themes/entreprise.css'),
  tableau: () => import('./themes/tableau.css'),
  trousse: () => import('./themes/trousse.css'),
  noel: () => import('./themes/noel.css'),
  anniversaire: () => import('./themes/anniversaire.css'),
  nouvelan: () => import('./themes/nouvelan.css'),
  halloween: () => import('./themes/halloween.css'),
  boite: () => import('./themes/boite.css'),
  arcade: () => import('./themes/arcade.css'),
};

/**
 * Applies the quiz theme to the page during a game; `undefined` (no game yet) keeps the interface
 * in its light/dark mode. Set on <body>, so it overrides the mode tokens declared on <html>.
 */
export function useTheme(theme: ThemeId | undefined) {
  useEffect(() => {
    if (!theme || theme === 'neutre') return;
    const root = document.body;
    let alive = true;
    // Switch only once the stylesheet is there, so the page never shows half a theme.
    void LOADERS[theme]().then(() => alive && root.setAttribute('data-theme', theme), () => {});
    return () => {
      alive = false;
      root.removeAttribute('data-theme');
    };
  }, [theme]);
}

/** Loads every theme stylesheet once `enabled`, for a gallery of previews; returns the themes ready so far. */
export function useAllThemeStyles(enabled: boolean): ReadonlySet<ThemeId> {
  const [ready, setReady] = useState<ReadonlySet<ThemeId>>(() => new Set<ThemeId>(['neutre']));
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    for (const [id, load] of Object.entries(LOADERS) as [ThemeId, () => Promise<unknown>][]) {
      void load().then(() => alive && setReady((r) => new Set(r).add(id)), () => {});
    }
    return () => {
      alive = false;
    };
  }, [enabled]);
  return ready;
}

/** Loads a theme stylesheet without applying it to the page: for previews scoped with `data-theme`. */
export function useThemeStyles(theme: ThemeId): boolean {
  const [ready, setReady] = useState<ThemeId | null>(null);
  useEffect(() => {
    if (theme === 'neutre') return;
    let alive = true;
    void LOADERS[theme]().then(() => alive && setReady(theme), () => {});
    return () => {
      alive = false;
    };
  }, [theme]);
  return theme === 'neutre' || ready === theme;
}

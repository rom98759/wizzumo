import { useEffect, useState } from 'react';
import type { ThemeId } from '../../../shared/themes.ts';
import { themeAttrs } from './themeLook.ts';

// One lazy chunk per theme: its fonts never reach a phone playing another theme.
const LOADERS: Record<ThemeId, () => Promise<unknown>> = {
  classique: () => import('./themes/classique.css'),
  pastel: () => import('./themes/pastel.css'),
  stade: () => import('./themes/stade.css'),
  riso: () => import('./themes/riso.css'),
  sobre: () => import('./themes/sobre.css'),
  copie: () => import('./themes/copie.css'),
  tableau: () => import('./themes/tableau.css'),
  trousse: () => import('./themes/trousse.css'),
  noel: () => import('./themes/noel.css'),
  anniversaire: () => import('./themes/anniversaire.css'),
  surprise: () => import('./themes/surprise.css'),
  nouvelan: () => import('./themes/nouvelan.css'),
  halloween: () => import('./themes/halloween.css'),
  disco: () => import('./themes/disco.css'),
  arcade: () => import('./themes/arcade.css'),
  pixel: () => import('./themes/pixel.css'),
};

/**
 * Applies the quiz theme to the page during a game; `undefined` (no game yet) keeps the interface
 * in its light/dark mode. Set on <body>, so it overrides the mode tokens declared on <html>.
 */
export function useTheme(theme: ThemeId | undefined, dark = false) {
  useEffect(() => {
    if (!theme) return;
    const root = document.body;
    const attrs = Object.entries(themeAttrs(theme, dark));
    let alive = true;
    // Switch only once the stylesheet is there, so the page never shows half a theme.
    void LOADERS[theme]().then(() => {
      if (!alive) return;
      for (const [name, value] of attrs) {
        if (value === undefined) root.removeAttribute(name);
        else root.setAttribute(name, value);
      }
    }, () => {});
    return () => {
      alive = false;
      for (const [name] of attrs) root.removeAttribute(name);
    };
  }, [theme, dark]);
}

/** Loads every theme stylesheet once `enabled`, for a gallery of previews; returns the themes ready so far. */
export function useAllThemeStyles(enabled: boolean): ReadonlySet<ThemeId> {
  const [ready, setReady] = useState<ReadonlySet<ThemeId>>(() => new Set<ThemeId>());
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
    let alive = true;
    void LOADERS[theme]().then(() => alive && setReady(theme), () => {});
    return () => {
      alive = false;
    };
  }, [theme]);
  return ready === theme;
}

import { useEffect } from 'react';
import type { ThemeId } from '../../../shared/themes.ts';

// One lazy chunk per theme: its fonts never reach a phone playing a neutral quiz.
const LOADERS: Record<Exclude<ThemeId, 'neutre'>, () => Promise<unknown>> = {
  plateau: () => import('./themes/plateau.css'),
  kermesse: () => import('./themes/kermesse.css'),
  copie: () => import('./themes/copie.css'),
  stickers: () => import('./themes/stickers.css'),
};

/** Applies the quiz theme to the whole page; `undefined` (no game yet) keeps the neutral one. */
export function useTheme(theme: ThemeId | undefined) {
  useEffect(() => {
    if (!theme || theme === 'neutre') return;
    const root = document.documentElement;
    let alive = true;
    // Switch only once the stylesheet is there, so the page never shows half a theme.
    void LOADERS[theme]().then(() => alive && root.setAttribute('data-theme', theme), () => {});
    return () => {
      alive = false;
      root.removeAttribute('data-theme');
    };
  }, [theme]);
}

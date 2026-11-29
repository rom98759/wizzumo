import type { CSSProperties } from 'react';
/** Answer shapes: colour alone never identifies an answer (colour-blind players, black & white TVs). */
const PATHS = [
  <path key="0" d="M12 3 22 20H2z" />,
  <path key="1" d="M12 2 22 12 12 22 2 12z" />,
  <circle key="2" cx="12" cy="12" r="10" />,
  <rect key="3" x="3" y="3" width="18" height="18" rx="2" />,
  <path key="4" d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.3 5.8 21l1.6-7.1L2 9.2l7.1-.6z" />,
  <path key="5" d="M12 2 22 9.3 18.2 21H5.8L2 9.3z" />,
];
export const SHAPE_NAMES = ['triangle', 'losange', 'rond', 'carré', 'étoile', 'pentagone'] as const;

export function Shape({ index, className }: { index: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {PATHS[index % PATHS.length]}
    </svg>
  );
}

/** Options 5 and 6 reuse the first two colours; their shape tells them apart. */
export const ansVars = (index: number) => {
  const n = (index % 4) + 1;
  return { backgroundColor: `var(--ans-${n})`, color: `var(--on-ans-${n})` };
};

/** ansVars plus the theme's tile fill (ribbon, gloss…): only for real answer buttons. */
export const tileVars = (index: number) => ({ ...ansVars(index), backgroundImage: 'var(--tile-image)' });

/** Same colours as CSS variables only, for parts that paint just a piece of themselves (vote bars). */
export const ansColorVars = (index: number) => {
  const n = (index % 4) + 1;
  return { '--ans': `var(--ans-${n})`, '--on-ans': `var(--on-ans-${n})` } as CSSProperties;
};

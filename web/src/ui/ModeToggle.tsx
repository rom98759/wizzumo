import { t } from '../i18n/fr.ts';
import { useMode } from './useMode.ts';

export const SUN = 'M12 4V2M12 22v-2M4.9 4.9 3.5 3.5M20.5 20.5l-1.4-1.4M4 12H2M22 12h-2M4.9 19.1l-1.4 1.4M20.5 3.5l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z';
export const MOON = 'M20.5 14.1A8.5 8.5 0 0 1 9.9 3.5 8.5 8.5 0 1 0 20.5 14.1Z';

/** Light / dark switch for the interface; a game in progress always shows the quiz theme. */
export function ModeToggle({ className = '' }: { className?: string }) {
  const [mode, toggle] = useMode();
  const label = mode === 'dark' ? t.mode.toLight : t.mode.toDark;
  return (
    <button className={`btn btn-ghost btn-sm btn-icon ${className}`} type="button" aria-label={label} title={label} onClick={toggle}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={mode === 'dark' ? SUN : MOON} />
      </svg>
    </button>
  );
}

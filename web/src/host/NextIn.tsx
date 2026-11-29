import type { CSSProperties } from 'react';
import { t } from '../i18n/fr.ts';
import { useCountdown } from '../ui/useCountdown.ts';
import s from './host.module.css';

/** « Suite dans 8 s » while the game moves on by itself; stays in view even when the controls fade. */
export function NextIn({ next, screen }: { next: { remainingMs: number; totalMs: number }; screen: string }) {
  const left = useCountdown(next.remainingMs, screen);
  const ratio = next.totalMs > 0 ? Math.min(1, left / next.totalMs) : 0;
  return (
    <span className={`${s.nextIn} num`} role="timer" aria-label={t.tv.nextIn(Math.ceil(left / 1000))} style={{ '--p': ratio } as CSSProperties}>
      <span className={s.nextInBar} aria-hidden="true" />
      {t.tv.nextIn(Math.ceil(left / 1000))}
    </span>
  );
}

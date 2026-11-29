import type { ReactNode } from 'react';
import type { PlayerEntry, Progress } from '../../../shared/protocol.ts';
import { formatPoints } from '../i18n/format.ts';
import { t } from '../i18n/fr.ts';
import { Avatar } from '../ui/Avatar.tsx';
import s from './player.module.css';

const RING = 2 * Math.PI * 19;

/** Seconds left inside a ring that empties with them. */
export function TimerRing({ left, total }: { left: number; total: number }) {
  const ratio = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <span className={`${s.ring} num`} role="timer" aria-label={t.answer.timeLeft}>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle className={s.ringTrack} cx="22" cy="22" r="19" />
        <circle className={s.ringFill} cx="22" cy="22" r="19" strokeDasharray={RING} strokeDashoffset={RING * (1 - ratio)} />
      </svg>
      {Math.ceil(left / 1000)}
    </span>
  );
}

/**
 * Phone layout: optional top bar (progress, timer), content, and the player's own footer.
 * `game` lets answer tiles run almost to the screen edges, like a game pad.
 */
export function Phone({ progress, right, me, game = false, children }: { progress?: Progress | undefined; right?: ReactNode; me?: PlayerEntry | undefined; game?: boolean; children: ReactNode }) {
  return (
    <main className={`${s.phone} ${game ? s.game : ''}`}>
      {(progress || right) && (
        <div className={`${s.top} num`}>
          <span>{progress ? t.progress(progress.index + 1, progress.total) : ''}</span>
          <span>{right}</span>
        </div>
      )}
      {children}
      {me && (
        <footer className={`${s.foot} num`}>
          <span className={s.me}><Avatar emoji={me.avatar} size="sm" color={me.color} />{me.name}</span>
          <span>{t.pts(formatPoints(me.score))}</span>
        </footer>
      )}
    </main>
  );
}

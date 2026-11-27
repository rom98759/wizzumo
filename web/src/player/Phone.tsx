import type { ReactNode } from 'react';
import type { PlayerEntry, Progress } from '../../../shared/protocol.ts';
import { formatPoints } from '../i18n/format.ts';
import { t } from '../i18n/fr.ts';
import { Avatar } from '../ui/Avatar.tsx';
import s from './player.module.css';

/** Phone layout: optional top bar (progress, timer), content, and the player's own footer. */
export function Phone({ progress, right, me, children }: { progress?: Progress | undefined; right?: ReactNode; me?: PlayerEntry | undefined; children: ReactNode }) {
  return (
    <main className={s.phone}>
      {(progress || right) && (
        <div className={`${s.top} num`}>
          <span>{progress ? t.progress(progress.index + 1, progress.total) : ''}</span>
          <span>{right}</span>
        </div>
      )}
      {children}
      {me && (
        <footer className={`${s.foot} num`}>
          <span className={s.me}><Avatar emoji={me.avatar} size="sm" />{me.name}</span>
          <span>{t.pts(formatPoints(me.score))}</span>
        </footer>
      )}
    </main>
  );
}

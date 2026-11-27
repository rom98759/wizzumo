import type { ReactNode } from 'react';
import type { CloseReason, PlayerEntry, Progress } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { Phone } from './Phone.tsx';
import s from './player.module.css';

/** A centred message screen: waiting, paused, answer sent… */
export function Status({ title, hint, progress, me, children }: { title: string; hint?: string | undefined; progress?: Progress | undefined; me?: PlayerEntry | undefined; children?: ReactNode }) {
  return (
    <Phone progress={progress} me={me}>
      <div className={s.wait}>
        <h1 className={s.waitTitle}>{title}</h1>
        {hint && <p className={s.hint}>{hint}</p>}
        {children}
      </div>
    </Phone>
  );
}

export function Closed({ reason, onAgain }: { reason: CloseReason; onAgain: () => void }) {
  const c = t.status.closed[reason];
  return (
    <Status title={c.title} hint={c.body}>
      <button className="btn btn-primary btn-lg" type="button" onClick={onAgain}>{t.status.again}</button>
    </Status>
  );
}

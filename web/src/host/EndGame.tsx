import { useState } from 'react';
import type { KClient } from '../net/client.ts';
import { t } from '../i18n/fr.ts';
import s from './host.module.css';

/** Cuts the game for everyone, from the TV's bar: an icon, then a plain yes/no (never a one-click). */
export function EndGame({ socket }: { socket: KClient }) {
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <span className={s.endAsk} role="group" aria-label={t.remote.endAsk}>
        {t.remote.endAsk}
        <button className="btn btn-secondary" type="button" onClick={() => setAsking(false)}>{t.lobby.cancel}</button>
        <button className="btn btn-danger" type="button" onClick={() => socket.emit('host:end')}>{t.remote.endConfirm}</button>
      </span>
    );
  }
  return (
    <button className="btn btn-ghost btn-icon" type="button" aria-label={t.tv.end} title={t.tv.end} onClick={() => setAsking(true)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2v10M18.4 6.6a9 9 0 1 1-12.8 0" />
      </svg>
    </button>
  );
}

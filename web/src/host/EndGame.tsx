import { useState } from 'react';
import type { KClient } from '../net/client.ts';
import { t } from '../i18n/fr.ts';
import { EndConfirm } from '../ui/EndConfirm.tsx';
import s from './host.module.css';

/** Cuts the game for everyone from the TV: an icon in the bar (a text button on the podium), then a plain yes/no. */
export function EndGame({ socket, text }: { socket: KClient; text?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (asking) return <EndConfirm className={s.endAsk} onCancel={() => setAsking(false)} onEnd={() => socket.emit('host:end')} />;
  if (text) return <button className="btn btn-secondary" type="button" onClick={() => setAsking(true)}>{t.tv.end}</button>;
  return (
    <button className="btn btn-ghost btn-icon" type="button" aria-label={t.tv.end} title={t.tv.end} onClick={() => setAsking(true)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2v10M18.4 6.6a9 9 0 1 1-12.8 0" />
      </svg>
    </button>
  );
}

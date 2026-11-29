import { useState } from 'react';
import { REACTIONS } from '../../../shared/reactions.ts';
import { t } from '../i18n/fr.ts';
import { emitAck, type connect } from '../net/client.ts';
import s from './player.module.css';

/** A row of emoji at the bottom of the phone: a tap sends it flying up the TV. */
export function Reactions({ socket }: { socket: ReturnType<typeof connect> }) {
  const [sent, setSent] = useState<{ emoji: string; n: number } | null>(null);
  const send = (emoji: string) => {
    setSent((p) => ({ emoji, n: (p?.n ?? 0) + 1 }));
    navigator.vibrate?.(10);
    void emitAck(socket, 'player:react', { emoji });
  };
  return (
    <nav className={s.reactions} aria-label={t.reactions.label}>
      {REACTIONS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          className={s.reaction}
          aria-label={t.reactions.send(emoji)}
          // re-keyed on each tap so the little pop plays again
          data-pop={sent?.emoji === emoji ? sent.n : undefined}
          onClick={() => send(emoji)}
        >
          <span key={sent?.emoji === emoji ? sent.n : 0} aria-hidden="true">{emoji}</span>
        </button>
      ))}
    </nav>
  );
}

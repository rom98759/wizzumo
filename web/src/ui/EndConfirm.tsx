import { useEffect, useRef } from 'react';
import { t } from '../i18n/fr.ts';

/**
 * The one « Terminer pour tout le monde ? » question, wherever a game can be ended (TV bar, podium, remote):
 * a plain cancel / confirm pair, focus on « Annuler » so a stray Enter never ends the evening.
 */
export function EndConfirm({ onEnd, onCancel, className, big }: { onEnd: () => void; onCancel: () => void; className?: string | undefined; big?: boolean }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  const size = big ? ' btn-lg' : '';
  return (
    <div className={className} role="group" aria-label={t.remote.endAsk}>
      <span>{t.remote.endAsk}</span>
      <button ref={cancel} className={`btn btn-secondary${size}`} type="button" onClick={onCancel}>{t.remote.cancel}</button>
      <button className={`btn btn-danger${size}`} type="button" onClick={onEnd}>{t.remote.endConfirm}</button>
    </div>
  );
}

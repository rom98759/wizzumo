import type { Admission } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { emitAck, type KClient } from '../net/client.ts';
import { Avatar } from '../ui/Avatar.tsx';
import s from './remote.module.css';

/** Players knocking once the game has started: one line each (the list scrolls by hand past 5), or all at once. */
export function Requests({ requests, socket }: { requests: Admission['requests']; socket: KClient }) {
  const answer = (requestId: string, accept: boolean) => void emitAck(socket, 'host:admit', { requestId, accept });
  return (
    <section className={s.requests} aria-label={t.remote.requests(requests.length)}>
      <div className={s.requestsHead}>
        <h2 className={s.label}>{t.remote.requests(requests.length)}</h2>
        {requests.length >= 2 && (
          <button className="btn btn-secondary btn-sm" type="button" onClick={() => void emitAck(socket, 'host:admit:all', {})}>{t.remote.acceptAll(requests.length)}</button>
        )}
      </div>
      <ul>
        {requests.map((r) => (
          <li key={r.id}>
            <Avatar emoji={r.avatar} color={r.color} size="sm" />
            <span className={s.requestName}>{r.name}</span>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => answer(r.id, false)}>{t.remote.refuse}</button>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => answer(r.id, true)}>{t.remote.accept}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

import type { Admission } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { emitAck, type KClient } from '../net/client.ts';
import { Avatar } from '../ui/Avatar.tsx';
import s from './remote.module.css';

/** Players knocking once the game has started: one line each, let in or turn away. */
export function Requests({ requests, socket }: { requests: Admission['requests']; socket: KClient }) {
  const answer = (requestId: string, accept: boolean) => void emitAck(socket, 'host:admit', { requestId, accept });
  return (
    <section className={s.requests} aria-label={t.remote.requests(requests.length)}>
      <h2 className={s.label}>{t.remote.requests(requests.length)}</h2>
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

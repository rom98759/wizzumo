import type { HostView } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import type { KClient } from '../net/client.ts';
import { emitAck } from '../net/client.ts';
import { Avatar } from '../ui/Avatar.tsx';
import s from './host.module.css';

/** Players asking to come in, when no remote is there to answer: small, above « Suivant », mouse only. */
export function JoinRequests({ requests, socket }: { requests: HostView['requests']; socket: KClient }) {
  if (requests.length === 0) return null;
  const answer = (requestId: string, accept: boolean) => void emitAck(socket, 'host:admit', { requestId, accept });
  return (
    <section className={s.joinRequests} aria-label={t.tv.joinRequests}>
      <ul>
        {requests.slice(0, 3).map((r) => (
          <li key={r.id}>
            <Avatar emoji={r.avatar} color={r.color} size="sm" />
            <span className={s.joinName}>{t.tv.wantsIn(r.name)}</span>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => answer(r.id, false)}>{t.remote.refuse}</button>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => answer(r.id, true)}>{t.remote.accept}</button>
          </li>
        ))}
      </ul>
      {requests.length > 3 && <p className={s.joinMore}>{t.tv.moreRequests(requests.length - 3)}</p>}
    </section>
  );
}

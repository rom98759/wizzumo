import { useCallback, useMemo, useState } from 'react';
import type { PlayerView } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { connect, emitAck } from '../net/client.ts';
import { createSession } from '../net/session.ts';
import { useRoom } from '../net/useRoom.ts';
import { Join } from './Join.tsx';
import { Lobby } from './Lobby.tsx';
import s from './player.module.css';
import { Closed, Status } from './Status.tsx';

const session = createSession(sessionStorage);

export default function PlayerApp({ initialCode }: { initialCode: string | null }) {
  const socket = useMemo(connect, []);
  const [code, setCode] = useState<string | null>(() => (initialCode && session.loadPlayer(initialCode) ? initialCode : null));
  const [notice, setNotice] = useState<string | null>(null);

  // Runs on every (re)connection: the server forgets a dropped socket, so the saved session re-attaches.
  const attach = useCallback(() => {
    if (!code) return;
    const saved = session.loadPlayer(code);
    if (!saved) return setCode(null);
    void emitAck(socket, 'player:attach', { code, playerId: saved.playerId, token: saved.token }).then((r) => {
      if (r.ok || r.error === 'timeout') return;
      session.clearPlayer(code);
      setCode(null);
    });
  }, [code, socket]);

  const room = useRoom<PlayerView>(socket, attach);

  const leave = () => {
    if (code) session.clearPlayer(code);
    room.reset();
    setNotice(null);
    setCode(null);
  };

  if (room.closed) return <Closed reason={room.closed} onAgain={leave} />;

  if (!code || !room.view) {
    if (code) return <Status title={t.loading} />;
    return (
      <Join
        socket={socket}
        initialCode={initialCode}
        notice={notice}
        onJoined={(c, playerId, token) => {
          session.savePlayer(c, { playerId, token });
          history.replaceState(null, '', `/?code=${c}`);
          setCode(c);
        }}
      />
    );
  }

  const view = room.view;
  return (
    <>
      <PlayerScreen view={view} socket={socket} />
      {!room.connected && <p className={s.banner} role="status">{t.reconnecting}</p>}
    </>
  );
}

function PlayerScreen({ view, socket }: { view: PlayerView; socket: ReturnType<typeof connect> }) {
  if (view.paused) return <Status title={t.status.paused} hint={t.status.pausedHint} me={view.me} />;
  switch (view.phase) {
    case 'lobby':
      return <Lobby view={view} socket={socket} />;
    case 'reading':
      return <Status title={t.status.reading} progress={view.progress} me={view.me} />;
    case 'content':
      return <Status title={t.status.content} progress={view.progress} me={view.me} />;
    default:
      return <Status title={t.status.sent} hint={t.status.sentHint} me={view.me} />;
  }
}

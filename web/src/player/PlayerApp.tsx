import { useCallback, useMemo, useState } from 'react';
import { formatSeconds } from '../i18n/format.ts';
import type { PlayerView } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { connect, emitAck } from '../net/client.ts';
import { createSession } from '../net/session.ts';
import { useRoom } from '../net/useRoom.ts';
import { Answer } from './Answer.tsx';
import { loadPrefs, savePrefs } from './answer.ts';
import { Join } from './Join.tsx';
import { Lobby } from './Lobby.tsx';
import { Result } from './Result.tsx';
import { Leaderboard, Podium } from './Standing.tsx';
import s from './player.module.css';
import { ModeToggle } from '../ui/ModeToggle.tsx';
import { useTheme } from '../ui/useTheme.ts';
import { screenAnnouncement, screenKey } from '../ui/screen.ts';
import { useScreenChange } from '../ui/useScreenChange.ts';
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
  useTheme(room.view?.theme);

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
      <>
      <ModeToggle className="corner-toggle" />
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
      </>
    );
  }

  return <InGame view={room.view} socket={socket} connected={room.connected} />;
}

function InGame({ view, socket, connected }: { view: PlayerView; socket: ReturnType<typeof connect>; connected: boolean }) {
  const live = useScreenChange(screenKey(view), screenAnnouncement(view));
  return (
    <>
      <PlayerScreen view={view} socket={socket} />
      <p className="sr-only" role="status">{live}</p>
      {!connected && <p className={s.banner} role="status">{t.reconnecting}</p>}
    </>
  );
}

function PlayerScreen({ view, socket }: { view: PlayerView; socket: ReturnType<typeof connect> }) {
  const [compact, setCompact] = useState(() => loadPrefs(localStorage).compact);
  // Answer time per question index, measured on the phone (the server keeps its own for scoring).
  const [sent, setSent] = useState<{ index: number; ms: number } | null>(null);
  const toggleCompact = () => {
    savePrefs(localStorage, { compact: !compact });
    setCompact(!compact);
  };
  if (view.paused) return <Status title={t.status.paused} hint={t.status.pausedHint} me={view.me} />;
  switch (view.phase) {
    case 'lobby':
      return <Lobby view={view} socket={socket} compact={compact} onToggleCompact={toggleCompact} />;
    case 'answering': {
      if (!view.answered) {
        return <Answer key={view.progress.index} view={view} socket={socket} compact={compact} onToggleCompact={toggleCompact} onSent={(ms) => setSent({ index: view.progress.index, ms })} />;
      }
      const ms = sent?.index === view.progress.index ? sent.ms : null;
      return <Status title={t.status.sent} hint={ms === null ? t.status.sentHint : `${t.answer.sentIn(formatSeconds(ms))}. ${t.status.sentHint}`} progress={view.progress} me={view.me} />;
    }
    case 'reading':
      return <Status title={t.status.reading} progress={view.progress} me={view.me} />;
    case 'reveal':
      return <Result view={view} />;
    case 'leaderboard':
      return <Leaderboard view={view} />;
    case 'podium':
      return <Podium view={view} />;
    case 'content':
      return <Status title={t.status.content} progress={view.progress} me={view.me} />;
  }
}

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { formatSeconds } from '../i18n/format.ts';
import type { PlayerEntry, PlayerView, Progress } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { connect, emitAck } from '../net/client.ts';
import { createSession } from '../net/session.ts';
import { useRoom } from '../net/useRoom.ts';
import { useResume } from '../net/useResume.ts';
import { Answer } from './Answer.tsx';
import { loadPrefs, savePrefs } from './answer.ts';
import { Join } from './Join.tsx';
import { forgetGame, recentGame, rememberGame } from './join.ts';
import { Lobby } from './Lobby.tsx';
import { Result } from './Result.tsx';
import { Reactions } from './Reactions.tsx';
import { Leaderboard, Podium } from './Standing.tsx';
import s from './player.module.css';
import { ModeToggle } from '../ui/ModeToggle.tsx';
import { useTheme } from '../ui/useTheme.ts';
import { useWakeLock } from '../ui/useWakeLock.ts';
import { screenAnnouncement, screenKey } from '../ui/screen.ts';
import { useScreenChange } from '../ui/useScreenChange.ts';
import { useOnline } from '../ui/useOnline.ts';
import { Closed, Status } from './Status.tsx';
import { LeaveContext } from './leave.ts';
import { revealDelayFor } from '../host/reveal.ts';

const session = createSession(sessionStorage);

// Outside React: a render React throws away (a lazy screen still loading) would open a second socket.
let shared: ReturnType<typeof connect> | null = null;
const playerSocket = () => (shared ??= connect());

export default function PlayerApp({ initialCode }: { initialCode: string | null }) {
  const socket = playerSocket();
  // without a code in the link (back button, home page), the last game this phone joined
  const [lastCode] = useState(() => initialCode ?? recentGame(localStorage, Date.now()));
  const [code, setCode] = useState<string | null>(() => (lastCode && session.loadPlayer(lastCode) ? lastCode : null));
  const [notice, setNotice] = useState<string | null>(null);
  // asked to join a game already running: waits for the remote to let this phone in
  const [pending, setPending] = useState(false);

  // Runs on every (re)connection: the server forgets a dropped socket, so the saved session re-attaches.
  const attach = useCallback(() => {
    if (!code) return;
    const saved = session.loadPlayer(code);
    if (!saved) return setCode(null);
    void emitAck(socket, 'player:attach', { code, playerId: saved.playerId, token: saved.token }).then((r) => {
      if (r.ok) return setPending(r.pending === true);
      if (r.error === 'timeout') return;
      session.clearPlayer(code);
      setNotice(t.join.resumeFailed);
      setCode(null);
    });
  }, [code, socket]);

  const room = useRoom<PlayerView>(socket, attach);
  // the socket notices a dead network only after its ping timeout; the browser knows at once
  const online = useOnline();
  useTheme(room.view?.theme, room.view?.dark);
  useResume(socket);
  useWakeLock(!!room.view && room.view.phase !== 'podium');

  // `forget` once the game is over; a quit keeps the code, since it may have been a wrong tap
  const leave = (forget = false) => {
    if (code) session.clearPlayer(code);
    if (forget) forgetGame(localStorage);
    room.reset();
    setNotice(null);
    setPending(false);
    setCode(null);
  };

  if (room.closed) return <Closed reason={room.closed} onAgain={() => leave(true)} />;

  if (!code || !room.view) {
    if (code && pending) {
      return (
        <Status title={t.join.pendingTitle} hint={t.join.pendingHint}>
          <button className="btn btn-ghost" type="button" onClick={() => { void emitAck(socket, 'player:leave', {}); leave(); }}>{t.join.pendingCancel}</button>
        </Status>
      );
    }
    if (code) return <Status title={t.loading} />;
    return (
      <>
      <ModeToggle className="corner-toggle" />
      <Join
        socket={socket}
        initialCode={lastCode}
        notice={notice}
        onJoined={(c, playerId, token, waiting) => {
          session.savePlayer(c, { playerId, token });
          setPending(waiting);
          rememberGame(localStorage, c, Date.now());
          history.replaceState(null, '', `/?code=${c}`);
          setCode(c);
        }}
      />
      </>
    );
  }

  const quit = () => {
    // the answer does not matter: this phone leaves either way
    void emitAck(socket, 'player:leave', {});
    leave();
  };
  return <InGame view={room.view} socket={socket} connected={room.connected && online} onLeave={() => leave(true)} onQuit={quit} />;
}

function InGame({ view, socket, connected, onLeave, onQuit }: { view: PlayerView; socket: ReturnType<typeof connect>; connected: boolean; onLeave: () => void; onQuit: () => void }) {
  const live = useScreenChange(screenKey(view), screenAnnouncement(view));
  // never while choosing an answer: a stray tap must not cost a question
  const choosing = view.phase === 'answering' && !view.answered;
  const react = view.reactions && !view.paused && !choosing;
  return (
    <LeaveContext.Provider value={choosing || view.phase === 'podium' ? null : onQuit}>
      {/* same element either way: the screen is not rebuilt when the row comes and goes */}
      <div className={react ? s.withReactions : undefined}>
        <PlayerScreen view={view} socket={socket} onLeave={onLeave} />
      </div>
      {react && <Reactions socket={socket} />}
      <p className="sr-only" role="status">{live}</p>
      {!connected && <p className={s.banner} role="status">{t.reconnecting}</p>}
    </LeaveContext.Provider>
  );
}

function PlayerScreen({ view, socket, onLeave }: { view: PlayerView; socket: ReturnType<typeof connect>; onLeave: () => void }) {
  const [compact, setCompact] = useState(() => loadPrefs(localStorage).compact);
  // Answer time per question index, measured on the phone (the server keeps its own for scoring).
  const [sent, setSent] = useState<{ index: number; ms: number; summary: string } | null>(null);
  const toggleCompact = () => {
    savePrefs(localStorage, { compact: !compact });
    setCompact(!compact);
  };
  const sentScreen = (progress: Progress, me: PlayerEntry) => {
    const mine = sent?.index === progress.index ? sent : null;
    return (
      <Status title={t.status.sent} hint={mine ? `${t.answer.sentIn(formatSeconds(mine.ms))}. ${t.status.sentHint}` : t.status.sentHint} progress={progress} me={me}>
        {mine && <p className={s.recall}><span className={s.recallLabel}>{t.status.yourAnswer}</span> {mine.summary}</p>}
      </Status>
    );
  };
  if (view.paused) return <Status title={t.status.paused} hint={t.status.pausedHint} me={view.me} />;
  switch (view.phase) {
    case 'lobby':
      return <Lobby view={view} socket={socket} compact={compact} onToggleCompact={toggleCompact} />;
    case 'answering': {
      if (!view.answered) {
        // a brainstorm is answered twice (ideas, then votes): each round is a fresh screen
        return <Answer key={`${view.progress.index}:${view.question.type === 'brainstorm' ? view.question.stage : ''}`} view={view} socket={socket} compact={compact} onSent={(ms, summary) => setSent({ index: view.progress.index, ms, summary })} />;
      }
      return sentScreen(view.progress, view.me);
    }
    case 'reading':
      return <Status title={t.status.reading} progress={view.progress} me={view.me} />;
    case 'reveal':
      // the TV first grows the vote bars, then lights the right answer: the phone must not tell before it
      return view.result.answered ? (
        <Held key={view.progress.index} ms={revealDelayFor(view.question.type) + PHONE_LAG_MS} waiting={sentScreen(view.progress, view.me)}>
          <Result view={view} />
        </Held>
      ) : (
        <Result view={view} />
      );
    case 'leaderboard':
      return <Leaderboard view={view} />;
    case 'podium':
      return <Podium view={view} onLeave={onLeave} />;
    case 'content':
      return <Status title={t.status.content} progress={view.progress} me={view.me} />;
  }
}

/** A little after the TV shows the right answer: the screens rarely receive the view at the same instant. */
const PHONE_LAG_MS = 300;

/** Shows `waiting` for `ms`, then the children. */
function Held({ ms, waiting, children }: { ms: number; waiting: ReactNode; children: ReactNode }) {
  const [ready, setReady] = useState(ms <= 0);
  useEffect(() => {
    if (ms <= 0) return;
    const id = setTimeout(() => setReady(true), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return <>{ready ? children : waiting}</>;
}

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { resultsKey, resultsShown } from './results.ts';
import type { HostView, JoinInfo } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { connect, emitAck, type KClient } from '../net/client.ts';
import { createSession, screenStart } from '../net/session.ts';
import { useAccess } from '../net/useAccess.ts';
import { useRoom } from '../net/useRoom.ts';
import { useMusic } from '../audio/useMusic.ts';
import { forgetLocalScreen, rememberLocalScreen } from './localScreens.ts';
import { tvZoom } from './zoom.ts';
import { ReactionLayer } from './ReactionLayer.tsx';
import { toggleFullscreen } from './fullscreen.ts';
import { hostAction } from './keys.ts';
import { savedJoinBase } from './joinBase.ts';
import { Lobby } from './Lobby.tsx';
import { Login } from './Login.tsx';
import { QuizPicker } from './QuizPicker.tsx';
import { Stage } from './Stage.tsx';
import { ModeToggle } from '../ui/ModeToggle.tsx';
import { useTheme } from '../ui/useTheme.ts';
import s from './host.module.css';
import type { LaunchOptions } from '../router.ts';
import { launchSettings } from '../ui/launch.ts';

const session = createSession(sessionStorage);

type HostProps = { quiz: string | null; launch: LaunchOptions | null; join: string | null };

/** Every TV screen is drawn for 1280×720 and scaled as a whole to the window (zoom.ts). */
export default function HostApp(props: HostProps) {
  const zoom = useTvZoom();
  // the page decor of a theme (garlands, stickers) is sized in px at 1280×720 and follows the TV zoom
  useEffect(() => {
    document.body.style.setProperty('--decor-zoom', String(zoom));
    return () => {
      document.body.style.removeProperty('--decor-zoom');
    };
  }, [zoom]);
  return (
    <div style={{ zoom, '--tv-h': `calc(100dvh / ${zoom})`, '--tv-w': `calc(100vw / ${zoom})` } as CSSProperties}>
      <HostScreens {...props} />
    </div>
  );
}

function HostScreens({ quiz, launch, join: launchJoin }: HostProps) {
  const socket = useMemo(connect, []);
  const [access, checkAccess] = useAccess();
  const [room, setRoom] = useState(() => screenStart(quiz, session.loadHost()));
  const [join, setJoin] = useState<JoinInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  // the short name this TV shows while it waits for a quiz launched from a phone
  const [screenLabel, setScreenLabel] = useState<string | null>(null);


  const attach = useCallback(() => {
    if (!room) return;
    void emitAck(socket, 'host:attach', { code: room.code, hostToken: room.hostToken, role: 'screen' }).then((r) => {
      if (r.ok) return setJoin(r);
      if (r.error === 'timeout') return;
      session.clearHost();
      setRoom(null);
      setError(t.picker.lost);
    });
  }, [room, socket]);
  const live = useRoom<HostView>(socket, attach);

  const create = async (quizId: string, options: LaunchOptions | null, chosenJoin: string | null) => {
    setError(null);
    const joinBase = chosenJoin ?? savedJoinBase(localStorage);
    const r = await emitAck(socket, 'host:create', {
      quizId,
      origin: location.origin,
      ...(joinBase ? { joinBase } : {}),
      ...(options ? { settings: launchSettings(options) } : {}),
    });
    if (!r.ok) return setError(r.error === 'auth' ? t.picker.authLost : t.picker.createFailed);
    const saved = { code: r.code, hostToken: r.hostToken };
    session.saveHost(saved);
    setJoin(r);
    setRoom(saved);
  };

  // "Jouer" from the admin opens /host?quiz=<id>: start that quiz right away, once.
  const autoStart = useRef(quiz);
  useEffect(() => {
    const id = autoStart.current;
    if (access !== 'ok' || room || !id) return;
    autoStart.current = null;
    history.replaceState(null, '', '/host');
    void create(id, launch, launchJoin);
  });

  // a waiting label of this tab is not offered as "another TV" by the launch dialog of this browser
  useEffect(() => {
    if (!screenLabel) return;
    rememberLocalScreen(localStorage, screenLabel);
    const forget = () => forgetLocalScreen(localStorage, screenLabel);
    window.addEventListener('pagehide', forget);
    return () => {
      window.removeEventListener('pagehide', forget);
      forget();
    };
  }, [screenLabel]);

  // No game yet: offer this screen to the phones, and take the game a phone launches on it.
  useEffect(() => {
    if (access !== 'ok' || room || autoStart.current) return;
    const offer = () => void emitAck(socket, 'screen:wait', { origin: location.origin }).then((r) => r.ok && setScreenLabel(r.label));
    const launched = (p: JoinInfo & { code: string; hostToken: string }) => {
      const saved = { code: p.code, hostToken: p.hostToken };
      session.saveHost(saved);
      setJoin(p);
      setRoom(saved);
      setScreenLabel(null);
    };
    // leaving the page says so at once: otherwise the server lists this TV until its connection times out
    const leave = () => socket.disconnect();
    const back = (e: PageTransitionEvent) => e.persisted && socket.connect();
    socket.on('connect', offer);
    socket.on('screen:launched', launched);
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', back);
    if (socket.connected) offer();
    return () => {
      socket.off('connect', offer);
      socket.off('screen:launched', launched);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', back);
    };
  }, [access, room, socket]);

  const leave = () => {
    session.clearHost();
    live.reset();
    setJoin(null);
    setRoom(null);
  };

  useHostKeys(socket, live.view);
  const audible = useMusic(live.view, (track) => socket.emit('host:music:skip', { from: track }));
  useTheme(live.view?.theme, live.view?.dark);

  if (access === 'checking') return <main className={s.center}><p className={s.muted}>{t.loading}</p></main>;
  if (access === 'offline') {
    return (
      <main className={s.center}>
        <div className={s.card}>
          <p className={s.alert} role="alert">{t.picker.offline}</p>
          <button className="btn btn-secondary" type="button" onClick={checkAccess}>{t.picker.retry}</button>
        </div>
      </main>
    );
  }
  const corner = <ModeToggle className="corner-toggle" />;
  if (access === 'login') return <>{corner}<Login onDone={checkAccess} /></>;
  if (live.closed) {
    return (
      <main className={s.center}>
        <div className={s.card}>
          <h1 className={s.h1}>{t.host.closed}</h1>
          <button className="btn btn-primary btn-lg" type="button" onClick={leave}>{t.host.newGame}</button>
        </div>
      </main>
    );
  }
  if (!room) return <>{corner}<QuizPicker onPick={create} error={error} screenLabel={screenLabel} /></>;
  const view = live.view;
  if (!view || !join) return <main className={s.center}><p className={s.muted}>{t.loading}</p></main>;

  return (
    <>
      {view.phase === 'lobby' ? (
        <Lobby view={view} join={join} socket={socket} onJoinInfo={setJoin} onNext={() => socket.emit('host:next', { expected: 'lobby' })} audible={audible} />
      ) : (
        <Stage view={view} socket={socket} audible={audible} />
      )}
      {view.reactions && <ReactionLayer socket={socket} />}
      {!live.connected && <p className={s.banner} role="status">{t.reconnecting}</p>}
    </>
  );
}

/** Follows the window size: see tvZoom. */
function useTvZoom(): number {
  const [z, setZ] = useState(() => tvZoom(innerWidth, innerHeight));
  useEffect(() => {
    const update = () => setZ(tvZoom(innerWidth, innerHeight));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return z;
}

function useHostKeys(socket: KClient, view: HostView | null) {
  useEffect(() => {
    if (!view) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Typing in a field or pressing a focused button must keep its own meaning.
      if (target?.closest('input, textarea, select')) return;
      // A button focused by the keyboard keeps Space/Enter; one merely clicked with the mouse must not
      // swallow the host's next keypress (e.g. Space re-shuffling teams instead of starting the game).
      if (target?.closest('button, a') && target.matches(':focus-visible')) return;
      if (view.phase === 'podium') {
        const show = resultsKey(e.key, resultsShown(view.results), view.graded);
        if (show !== null) {
          e.preventDefault();
          return void socket.emit('host:results', { show });
        }
      }
      const action = hostAction(e.key, view.phase, view.players.length);
      // Space during a pause does nothing: the button says "Reprendre" first
      if (!action || (action === 'next' && view.paused)) return;
      e.preventDefault();
      if (action === 'next') socket.emit('host:next', { expected: view.phase });
      if (action === 'pause') socket.emit(view.paused ? 'host:resume' : 'host:pause');
      if (action === 'mute') socket.emit('host:settings', { muted: !view.muted });
      if (action === 'fullscreen') toggleFullscreen();
      if (action === 'nextTrack' && view.music.on && view.music.track !== null) socket.emit('host:music:skip', { from: view.music.track });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [socket, view]);
}

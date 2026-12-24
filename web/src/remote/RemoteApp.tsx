import { AUTO_ADVANCE_S } from '../../../shared/auto.ts';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SoundIcon } from '../ui/SoundIcon.tsx';
import { SkipIcon } from '../ui/MusicIcon.tsx';
import { currentTrack } from '../audio/music.ts';
import type { HostView, JoinInfo, RemoteView, ResultsTarget } from '../../../shared/protocol.ts';
import { resultsShown, stepResults } from '../host/results.ts';
import { RemoteResults } from './RemoteResults.tsx';
import { Requests } from './Requests.tsx';
import { JoinCode } from './JoinCode.tsx';
import { spacedCode } from '../host/joinBase.ts';
import { LivePanel } from './LivePanel.tsx';
import { hostAction, isIdeaRound, nextLabel } from '../host/keys.ts';
import { t } from '../i18n/fr.ts';
import { EndConfirm } from '../ui/EndConfirm.tsx';
import { connect, emitAck } from '../net/client.ts';
import { createSession } from '../net/session.ts';
import { useRoom } from '../net/useRoom.ts';
import { useTheme } from '../ui/useTheme.ts';
import s from './remote.module.css';
import { useCountdown } from '../ui/useCountdown.ts';

const session = createSession(sessionStorage);

/** Reads the token from the link once, then keeps it out of the address bar (history, screenshots). */
function useRemoteCredentials(code: string | null, token: string | null) {
  return useMemo(() => {
    if (code && token) {
      session.saveRemote({ code, hostToken: token });
      history.replaceState(null, '', location.pathname);
      return { code, hostToken: token };
    }
    return session.loadRemote();
  }, [code, token]);
}

export default function RemoteApp({ code, token }: { code: string | null; token: string | null }) {
  const creds = useRemoteCredentials(code, token);
  const socket = useMemo(connect, []);
  const [expired, setExpired] = useState(!creds);
  const [join, setJoin] = useState<JoinInfo | null>(null);
  // the players' address corrected on the TV after this phone attached
  useEffect(() => {
    socket.on('join', setJoin);
    return () => void socket.off('join', setJoin);
  }, [socket]);

  const attach = useCallback(() => {
    if (!creds) return;
    void emitAck(socket, 'host:attach', { code: creds.code, hostToken: creds.hostToken, role: 'remote' }).then((r) => {
      if (r.ok) return setJoin(r);
      if (r.error === 'timeout') return;
      session.clearRemote();
      setExpired(true);
    });
  }, [creds, socket]);
  const live = useRoom<HostView>(socket, attach);
  useTheme(live.view?.theme, live.view?.dark);

  if (expired) return <Message title={t.remote.expired} hint={t.remote.expiredHint} />;
  if (live.closed) return <Message title={t.remote.closed} hint={t.remote.closedHint} />;
  const view = live.view;
  if (!view) return <Message title={t.loading} />;
  return <Controls view={view} connected={live.connected} socket={socket} join={join} />;
}

function Message({ title, hint }: { title: string; hint?: string }) {
  return (
    <main className={s.msg}>
      <h1 className={s.h1}>{title}</h1>
      {hint && <p className={s.muted}>{hint}</p>}
      <a className="btn btn-primary" href="/admin/games">{t.remote.toGames}</a>
    </main>
  );
}

function Controls({ view, connected, socket, join }: { join: JoinInfo | null; view: HostView; connected: boolean; socket: ReturnType<typeof connect> }) {
  const [confirmEnd, setConfirmEnd] = useState(false);
  const running = view.phase === 'reading' || view.phase === 'answering';
  // Same rules as the TV keyboard: no start with an empty lobby, nothing after the podium.
  const canNext = hostAction(' ', view.phase, view.players.length) === 'next' && !(view.paused && running);
  const current = 'question' in view ? view.question.question : view.phase === 'content' ? view.slide.title : null;
  const next = view.nextQuestion;
  const nextText = next ? ('question' in next ? next.question : next.title) : null;
  const left = useCountdown('remainingMs' in view ? view.remainingMs : 0, `${view.phase}-${'progress' in view ? view.progress.index : -1}`, view.paused);

  const live = (view as Partial<RemoteView>).live ?? null;
  const roster = (view as Partial<RemoteView>).roster ?? null;
  const admission = (view as Partial<RemoteView>).admission ?? null;
  const shownNow = view.phase === 'podium' ? resultsShown(view.results) : 'podium';
  const show = (target: ResultsTarget) => socket.emit('host:results', { show: target });
  const track = currentTrack(view);
  const code = spacedCode(view.code);

  return (
    <main className={s.remote}>
      {/* always at hand: where we are, the time left, pause and sound */}
      <header className={s.top}>
        <span className={`${s.where} num`}>
          {'progress' in view ? t.progress(view.progress.index + 1, view.progress.total) : `${t.remote.players(view.players.length)} · ${code}`}
        </span>
        {running && (
          <span className={`${s.timer} num`} role="timer" aria-label={t.answer.timeLeft} data-paused={view.paused}>
            {Math.ceil(left / 1000)} s
          </span>
        )}
        {running && (
          <button className="btn btn-secondary btn-sm" type="button" onClick={() => socket.emit(view.paused ? 'host:resume' : 'host:pause')}>
            {view.paused ? t.tv.resume : t.tv.pause}
          </button>
        )}
        <button className="btn btn-ghost btn-sm btn-icon" type="button" aria-label={view.muted ? t.remote.unmute : t.remote.mute} title={view.muted ? t.remote.unmute : t.remote.mute} onClick={() => socket.emit('host:settings', { muted: !view.muted })}>
          <SoundIcon muted={view.muted} />
        </button>
      </header>

      <section className={s.info} aria-live="polite">
        <p className={s.phase}>{t.remote.phase[view.phase]}{view.paused ? ` · ${t.status.paused}` : ''}</p>
        {current && <p className={s.question}>{current}</p>}
        {admission && admission.requests.length > 0 && <Requests requests={admission.requests} socket={socket} />}
        <LivePanel view={view} live={live} roster={roster} onAuthors={(on) => socket.emit('host:settings', { authors: on })} />
        {view.phase === 'podium' && view.results && <RemoteResults results={view.results} onShow={show} />}
        {view.phase === 'lobby' && view.players.length === 0 && <p className={s.muted}>{t.remote.noPlayers}</p>}
        {view.phase !== 'podium' && (
          <div className={s.block}>
            <span className={s.label}>{t.remote.nextUp}</span>
            <p className={s.muted}>{nextText ?? t.remote.noNext}</p>
          </div>
        )}
        <details className={s.more}>
          <summary>{t.remote.more}</summary>
          {view.phase !== 'podium' && <JoinCode code={view.code} join={join} asks={view.phase !== 'lobby' && !!admission && !admission.auto} />}
          <div className={s.musicRow}>
            <label className={s.switch}>
              <input type="checkbox" checked={view.music.on} onChange={(e) => socket.emit('host:settings', { music: e.target.checked })} />
              {t.remote.music}
            </label>
            {view.music.on && track && (
              <>
                <span className={s.trackName}>{t.tv.nowPlaying(track.title, track.author)}</span>
                <button className="btn btn-secondary btn-sm" type="button" onClick={() => socket.emit('host:music:skip', { from: view.music.track! })}>
                  <SkipIcon size={16} /> {t.remote.nextTrack}
                </button>
              </>
            )}
          </div>
          {view.phase === 'lobby' && (
            <label className={s.switch}>
              <input type="checkbox" checked={view.shuffleQuestions} onChange={(e) => socket.emit('host:settings', { shuffleQuestions: e.target.checked })} />
              {t.launch.shuffle}
            </label>
          )}
          <label className={s.switch}>
            <input type="checkbox" checked={view.reactions} onChange={(e) => socket.emit('host:settings', { reactions: e.target.checked })} />
            {t.reactions.setting}
          </label>
          <div className={s.autoRow} role="group" aria-label={t.launch.auto}>
            <span className={s.autoLabel}>{t.launch.auto}</span>
            <div className={s.autoPills}>
              {AUTO_ADVANCE_S.map((n) => (
                <button key={n} type="button" className="btn btn-secondary btn-sm" aria-pressed={view.autoAdvance === n} onClick={() => socket.emit('host:settings', { autoAdvance: n })}>
                  {n === 0 ? t.launch.autoChoices[0] : `${n} s`}
                </button>
              ))}
            </div>
          </div>
          {admission && (
            <>
              <label className={s.switch}>
                <input type="checkbox" checked={admission.auto} onChange={(e) => socket.emit('host:settings', { autoAdmit: e.target.checked })} />
                {t.remote.autoAdmit}
              </label>
              <div className={s.autoRow} role="group" aria-label={t.remote.lateScore}>
                <span className={s.autoLabel}>{t.remote.lateScore}</span>
                <div className={s.autoPills}>
                  {(['last', 'zero'] as const).map((k) => (
                    <button key={k} type="button" className="btn btn-secondary btn-sm" aria-pressed={admission.lateScore === k} onClick={() => socket.emit('host:settings', { lateScore: k })}>
                      {t.remote.lateScores[k]}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          <label className={s.switch}>
            <input type="checkbox" checked={view.showLeaderboard} onChange={(e) => socket.emit('host:settings', { leaderboard: e.target.checked })} />
            {t.lobby.leaderboard}
          </label>
          {confirmEnd ? (
            <EndConfirm className={s.confirm} onCancel={() => setConfirmEnd(false)} onEnd={() => socket.emit('host:end')} />
          ) : (
            <button className="btn btn-ghost" type="button" onClick={() => setConfirmEnd(true)}>{t.remote.end}</button>
          )}
        </details>
      </section>

      {/* the one thing pressed all evening: big, at the bottom, under the thumb */}
      <footer className={s.dock}>
        {view.phase === 'podium' ? (
          confirmEnd ? (
            <EndConfirm className={s.confirm} big onCancel={() => setConfirmEnd(false)} onEnd={() => socket.emit('host:end')} />
          ) : view.graded > 0 ? (
            <div className={s.dockCol}>
              <button className={`btn btn-primary ${s.next}`} type="button" disabled={!connected} onClick={() => show(stepResults(shownNow, 1, view.graded) ?? 'grid')}>
                {shownNow === 'podium' ? t.results.open : shownNow === 'grid' ? t.remote.firstQuestion : shownNow + 1 >= view.graded ? t.results.grid : t.results.next}
              </button>
              <div className={s.row}>
                {shownNow !== 'podium' && <button className="btn btn-secondary" type="button" onClick={() => show('podium')}>{t.results.back}</button>}
                <button className="btn btn-ghost" type="button" onClick={() => setConfirmEnd(true)}>{t.remote.end}</button>
              </div>
            </div>
          ) : (
            <button className={`btn btn-secondary ${s.next}`} type="button" onClick={() => setConfirmEnd(true)}>{t.remote.end}</button>
          )
        ) : view.paused && running ? (
          // paused: the big button resumes, the next step comes after
          <button className={`btn btn-primary ${s.next}`} type="button" disabled={!connected} onClick={() => socket.emit('host:resume')}>{t.tv.resume}</button>
        ) : (
          <button className={`btn btn-primary ${s.next}`} type="button" disabled={!canNext || !connected} onClick={() => socket.emit('host:next', { expected: view.phase })}>
            {nextLabel(view.phase, isIdeaRound(view))}
          </button>
        )}
      </footer>
      {!connected && <p className={s.banner} role="status">{t.reconnecting}</p>}
    </main>
  );
}

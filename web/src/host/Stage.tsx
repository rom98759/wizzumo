import { useState } from 'react';
import type { HostView, ResultsTarget } from '../../../shared/protocol.ts';
import type { KClient } from '../net/client.ts';
import { t } from '../i18n/fr.ts';
import { toggleFullscreen } from './fullscreen.ts';
import { SoundIcon } from '../ui/SoundIcon.tsx';
import { EndGame } from './EndGame.tsx';
import { MusicControls } from './MusicControls.tsx';
import { isIdeaRound, nextLabel } from './keys.ts';
import { Content } from './screens/Content.tsx';
import { Leaderboard } from './screens/Leaderboard.tsx';
import { NextIn } from './NextIn.tsx';
import { Paused } from './screens/Paused.tsx';
import { Podium } from './screens/Podium.tsx';
import { Question } from './screens/Question.tsx';
import { Reveal } from './screens/Reveal.tsx';
import { Results } from './screens/Results.tsx';
import { screenAnnouncement, screenKey } from '../ui/screen.ts';
import { useScreenChange } from '../ui/useScreenChange.ts';
import s from './host.module.css';
import { useIdle } from '../ui/useIdle.ts';

type InGame = Exclude<HostView, { phase: 'lobby' }>;

export function Stage({ view, socket, audible }: { view: InGame; socket: KClient; audible: boolean }) {
  const running = view.phase === 'reading' || view.phase === 'answering';
  const key = 'progress' in view ? view.progress.index : -1;
  const live = useScreenChange(screenKey(view), screenAnnouncement(view));
  // Controls stay out of the picture until the mouse moves; a paused game keeps its pill in view.
  const idle = useIdle(2500);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const hide = idle && !(view.paused && running);
  return (
    <div className={s.stage} data-idle={hide}>
      <p className="sr-only" role="status">{live}</p>
      {/* reading and answering are one screen: a clip keeps playing when the answers open */}
      <Screen view={view} key={`${view.phase === 'answering' ? 'reading' : view.phase}-${key}`} onResults={(show) => socket.emit('host:results', { show })} />
      <div className={s.stageBar}>
        <button className="btn btn-ghost btn-icon" type="button" aria-label={view.muted ? t.tv.unmute : t.tv.mute} title={view.muted ? t.tv.unmute : t.tv.mute} onClick={() => socket.emit('host:settings', { muted: !view.muted })}>
          <SoundIcon muted={view.muted} size={22} />
        </button>
        <button className="btn btn-ghost btn-icon" type="button" aria-label={t.tv.fullscreen} title={t.tv.fullscreen} onClick={() => toggleFullscreen()}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
          </svg>
        </button>
        <MusicControls view={view} socket={socket} audible={audible} />
        {/* the podium has its own, bigger one */}
        {view.phase !== 'podium' && <EndGame socket={socket} />}
        {view.paused && running && <Paused />}
        {view.autoNext && <NextIn next={view.autoNext} screen={`${view.phase}-${key}`} />}
        {/* sound and full screen stay at hand; the game controls fade out while the mouse rests */}
        <div className={s.fading} data-hidden={hide}>
        {!(view.paused && running) && (
          <p className={s.keysHint} aria-hidden="true">
            {t.tv.keys.map(([k, what]) => (
              <span key={k}><kbd>{k}</kbd> {what}</span>
            ))}
          </p>
        )}
        {running && (
          <button className="btn btn-secondary" type="button" onClick={() => socket.emit(view.paused ? 'host:resume' : 'host:pause')}>
            {view.paused ? t.tv.resume : t.tv.pause}
          </button>
        )}
        {view.phase === 'podium' && view.graded > 0 && (
          <button className={`btn ${view.results ? 'btn-secondary' : 'btn-primary btn-lg'}`} type="button" onClick={() => socket.emit('host:results', { show: view.results ? 'podium' : 'grid' })}>
            {view.results ? t.results.back : t.results.open}
          </button>
        )}
        {view.phase === 'podium' ? (
          confirmEnd ? (
            <span className={s.endAsk} role="group" aria-label={t.remote.endAsk}>
              {t.remote.endAsk}
              <button className="btn btn-secondary" type="button" onClick={() => setConfirmEnd(false)}>{t.lobby.cancel}</button>
              <button className="btn btn-danger" type="button" onClick={() => socket.emit('host:end')}>{t.remote.endConfirm}</button>
            </span>
          ) : (
            <button className="btn btn-secondary" type="button" onClick={() => setConfirmEnd(true)}>{t.tv.end}</button>
          )
        ) : (
          // a paused question waits for "Reprendre": no reveal behind the pause
          <button className="btn btn-primary btn-lg" type="button" disabled={view.paused && running} onClick={() => socket.emit('host:next', { expected: view.phase })}>{nextLabel(view.phase, isIdeaRound(view))}</button>
        )}
        </div>
      </div>
    </div>
  );
}

function Screen({ view, onResults }: { view: InGame; onResults: (show: ResultsTarget) => void }) {
  switch (view.phase) {
    case 'reading':
    case 'answering':
      return <Question view={view} timeLimitKey={String(view.progress.index)} />;
    case 'reveal':
      return <Reveal view={view} />;
    case 'leaderboard':
      return <Leaderboard view={view} />;
    case 'content':
      return <Content view={view} />;
    case 'podium':
      return view.results ? <Results quizTitle={view.quizTitle} results={view.results} onShow={onResults} /> : <Podium view={view} />;
  }
}

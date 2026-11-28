import type { HostView } from '../../../shared/protocol.ts';
import type { KClient } from '../net/client.ts';
import { t } from '../i18n/fr.ts';
import { nextLabel } from './keys.ts';
import { Content } from './screens/Content.tsx';
import { Leaderboard } from './screens/Leaderboard.tsx';
import { Paused } from './screens/Paused.tsx';
import { Podium } from './screens/Podium.tsx';
import { Question } from './screens/Question.tsx';
import { Reveal } from './screens/Reveal.tsx';
import { screenAnnouncement, screenKey } from '../ui/screen.ts';
import { useScreenChange } from '../ui/useScreenChange.ts';
import s from './host.module.css';

type InGame = Exclude<HostView, { phase: 'lobby' }>;

export function Stage({ view, socket }: { view: InGame; socket: KClient }) {
  const running = view.phase === 'reading' || view.phase === 'answering';
  const key = 'progress' in view ? view.progress.index : -1;
  const live = useScreenChange(screenKey(view), screenAnnouncement(view));
  return (
    <div className={s.stage}>
      <p className="sr-only" role="status">{live}</p>
      <Screen view={view} key={`${view.phase}-${key}`} />
      <div className={s.stageBar}>
        <button className={`btn btn-ghost ${s.mute}`} type="button" aria-pressed={view.muted} onClick={() => socket.emit('host:settings', { muted: !view.muted })}>
          {view.muted ? t.tv.unmute : t.tv.mute}
        </button>
        {running && (
          <button className="btn btn-secondary" type="button" onClick={() => socket.emit(view.paused ? 'host:resume' : 'host:pause')}>
            {view.paused ? t.tv.resume : t.tv.pause}
          </button>
        )}
        {view.phase === 'podium' ? (
          <button className="btn btn-secondary" type="button" onClick={() => socket.emit('host:end')}>{t.tv.end}</button>
        ) : (
          <button className="btn btn-primary btn-lg" type="button" onClick={() => socket.emit('host:next', { expected: view.phase })}>{nextLabel(view.phase)}</button>
        )}
      </div>
      {view.paused && running && <Paused />}
    </div>
  );
}

function Screen({ view }: { view: InGame }) {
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
      return <Podium view={view} />;
  }
}

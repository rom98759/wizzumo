import type { HostView } from '../../../shared/protocol.ts';
import type { KClient } from '../net/client.ts';
import { t } from '../i18n/fr.ts';
import { nextLabel } from './keys.ts';
import { Content } from './screens/Content.tsx';
import { Leaderboard, fromPlayer, fromTeam } from './screens/Leaderboard.tsx';
import { MiniBoard } from './screens/MiniBoard.tsx';
import { revealDelayMs } from './reveal.ts';
import { Paused } from './screens/Paused.tsx';
import { Podium } from './screens/Podium.tsx';
import { Question } from './screens/Question.tsx';
import { Reveal } from './screens/Reveal.tsx';
import s from './host.module.css';

type InGame = Exclude<HostView, { phase: 'lobby' }>;

export function Stage({ view, socket, miniBoard }: { view: InGame; socket: KClient; miniBoard: boolean }) {
  const running = view.phase === 'reading' || view.phase === 'answering';
  const key = 'progress' in view ? view.progress.index : -1;
  const rows = view.mode === 'teams' ? view.teams.map(fromTeam) : view.players.map(fromPlayer);
  // Nothing to rank before the first points: the question gets the whole width.
  const side = miniBoard && (running || view.phase === 'reveal') && rows.some((r) => r.score > 0);
  return (
    <div className={s.stage}>
      <div className={side ? s.stageSplit : s.stageMain}>
        <Screen view={view} key={`${view.phase}-${key}`} />
        {side && (
          <div className={s.side}>
            <MiniBoard key={`${view.phase}-${key}`} rows={rows} animate={view.phase === 'reveal' && view.question.type !== 'poll'} delayMs={revealDelayMs() + 200} />
          </div>
        )}
      </div>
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

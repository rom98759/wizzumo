import type { Award, PlayerEntry, PlayerView, TeamEntry } from '../../../shared/protocol.ts';
import { formatPoints, formatRank } from '../i18n/format.ts';
import { awardLine, t } from '../i18n/fr.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Phone } from './Phone.tsx';
import s from './player.module.css';

type LeaderboardView = Extract<PlayerView, { phase: 'leaderboard' }>;
type PodiumView = Extract<PlayerView, { phase: 'podium' }>;

function Rows({ top, meId }: { top: PlayerEntry[]; meId: string }) {
  return (
    <ol className={s.board}>
      {top.map((p) => (
        <li key={p.id} className={p.id === meId ? s.boardMe : undefined}>
          <span className={`${s.boardRank} num`}>{p.rank}</span>
          <Avatar emoji={p.avatar} size="sm" />
          <span className={s.boardName}>{p.name}</span>
          <span className="num">{formatPoints(p.score)}</span>
        </li>
      ))}
    </ol>
  );
}

function MyTeam({ team }: { team: TeamEntry | null | undefined }) {
  if (!team) return null;
  return (
    <p className={`${s.hint} num`}>
      {t.standing.team(team.name, formatRank(team.rank), formatPoints(team.score))}
    </p>
  );
}

export function Leaderboard({ view }: { view: LeaderboardView }) {
  const { me } = view;
  return (
    <Phone progress={view.progress} me={me}>
      <h1 className={`${s.title} num`}>{t.standing.rank(formatRank(me.rank))}</h1>
      {me.delta > 0 && <p className={s.up}>{t.standing.climbed(me.delta)}</p>}
      {me.delta < 0 && <p className={s.down}>{t.standing.dropped(-me.delta)}</p>}
      <MyTeam team={view.myTeam} />
      <h2 className={s.kind}>{t.standing.top}</h2>
      <Rows top={view.top} meId={me.id} />
    </Phone>
  );
}

export function Podium({ view, onLeave }: { view: PodiumView; onLeave: () => void }) {
  const { me } = view;
  const names = new Map(view.top.map((p) => [p.id, p.name]));
  names.set(me.id, me.name);
  const teamNames = new Map(view.teams.map((x) => [x.id, x.name]));
  const myTeam = view.teams.find((x) => x.id === me.teamId);
  return (
    <Phone me={me}>
      <h1 className={`${s.title} num`}>{me.rank <= 3 ? t.standing.podiumWin(formatRank(me.rank)) : t.standing.podiumEnd(formatRank(me.rank))}</h1>
      <MyTeam team={myTeam} />
      {view.myAwards.length > 0 && (
        <section className={s.awards} aria-labelledby="awards">
          <h2 id="awards" className={s.kind}>{t.standing.myAwards}</h2>
          <ul>
            {view.myAwards.map((a: Award) => {
              const line = awardLine(a, (id) => names.get(id) ?? '?', (id) => teamNames.get(id) ?? '?');
              return (
                <li key={a.kind}><strong>{line.title}</strong><span>{line.detail}</span></li>
              );
            })}
          </ul>
        </section>
      )}
      <h2 className={s.kind}>{t.standing.top}</h2>
      <Rows top={view.top} meId={me.id} />
      <button className="btn btn-secondary btn-block" type="button" onClick={onLeave}>{t.standing.joinAnother}</button>
    </Phone>
  );
}

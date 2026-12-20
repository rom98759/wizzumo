import type { CSSProperties } from 'react';
import type { HostView } from '../../../../shared/protocol.ts';
import { formatPoints } from '../../i18n/format.ts';
import { awardLine, t } from '../../i18n/fr.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { FIT, fitLevel } from '../../ui/fit.ts';
import { nameOf } from './Fact.tsx';
import { Confetti } from '../Confetti.tsx';
import s from './screens.module.css';

type PodiumView = Extract<HostView, { phase: 'podium' }>;
type Spot = { id: string; rank: number; name: string; score: number; avatar?: string; color?: string };

/** Display order left→right is 2, 1, 3; they rise 3rd first, then 2nd, then the winner. */
const ORDER = [1, 0, 2] as const;
const DELAY = { 0: 1800, 1: 900, 2: 0 } as Record<number, number>;
const BLOCK = [s.p1b, s.p2b, s.p3b];

export function Podium({ view }: { view: PodiumView }) {
  const teams = view.mode === 'teams';
  const ranked: Spot[] = teams
    ? [...view.teams].sort((a, b) => a.rank - b.rank).map((x) => ({ id: x.id, rank: x.rank, name: x.name, score: x.score, color: x.color }))
    : [...view.players].sort((a, b) => a.rank - b.rank).map((p) => ({ id: p.id, rank: p.rank, name: p.name, score: p.score, avatar: p.avatar, color: p.color }));
  const teamName = (id: string) => view.teams.find((x) => x.id === id)?.name ?? '?';
  return (
    <main className={`${s.tv} ${s.podiumGrid}`}>
      <h1 className="sr-only">{t.tv.podium}</h1>
      <Confetti game={view.code} delayMs={DELAY[0]! + 700} />
      <div className={`${s.podium} num`}>
        {ORDER.map((place) => {
          const spot = ranked[place];
          if (!spot) return <div key={place} />;
          return (
            <div key={spot.id} className={s.step} data-winner={place === 0} style={{ animationDelay: `${DELAY[place]}ms`, '--d': `${DELAY[place]}ms` } as CSSProperties}>
              <span className={s.stepWho}>{spot.avatar ? <Avatar emoji={spot.avatar} size="xl" color={spot.color} /> : <span className={s.teamDotBig} style={{ background: spot.color }} aria-hidden="true" />}</span>
              <span className={s.nm} data-fit={fitLevel(spot.name, FIT.podiumName)}>{spot.name}</span>
              <span className={s.stepPts}>{t.pts(formatPoints(spot.score))}</span>
              <div className={`${s.block} ${BLOCK[place]}`}>{spot.rank}</div>
            </div>
          );
        })}
      </div>
      {ranked.length > 3 && (
        <ol className={`${s.others} num`} start={4} aria-label={t.tv.restLabel}>
          {ranked.slice(3, 8).map((spot) => (
            <li key={spot.id}><span className={s.rk}>{spot.rank}</span> {spot.name} <span className={s.stepPts}>{t.pts(formatPoints(spot.score))}</span></li>
          ))}
        </ol>
      )}
      {view.awards.length > 0 && (
        <section className={s.awardsBox} aria-labelledby="awards-title">
        <h2 id="awards-title" className={s.awardsTitle}>{t.tv.awards}</h2>
        <ul className={s.awards}>
          {view.awards.slice(0, 3).map((a) => {
            const line = awardLine(a, nameOf(view.players), teamName);
            return <li key={a.kind + a.playerId} className={s.award}><b>{line.title}</b><span>{line.detail}</span></li>;
          })}
        </ul>
        </section>
      )}
    </main>
  );
}

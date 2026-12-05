import { useLayoutEffect, useRef } from 'react';
import type { HostView, PlayerEntry, TeamEntry } from '../../../../shared/protocol.ts';
import { formatPoints } from '../../i18n/format.ts';
import { t } from '../../i18n/fr.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { FLAME_FROM, Flame } from '../../ui/Flame.tsx';
import { useCountUp } from '../../ui/useCountUp.ts';
import { flip } from '../flip.ts';
import { Fact } from './Fact.tsx';
import s from './screens.module.css';

type LeaderboardView = Extract<HostView, { phase: 'leaderboard' }>;
const TOP = 5;
const SLIDE_DELAY = 300;

export type Row = { id: string; rank: number; name: string; score: number; delta: number; gained: number; avatar?: string; color?: string; streak?: number };
export const fromPlayer = (p: PlayerEntry): Row => ({ id: p.id, rank: p.rank, name: p.name, score: p.score, delta: p.delta, gained: p.gained, avatar: p.avatar, color: p.color, streak: p.streak });
export const fromTeam = (x: TeamEntry): Row => ({ id: x.id, rank: x.rank, name: x.name, score: x.score, delta: x.delta, gained: x.gained, color: x.color });

export function Leaderboard({ view }: { view: LeaderboardView }) {
  const teams = view.mode === 'teams';
  const all = teams ? view.teams.map(fromTeam) : view.players.map(fromPlayer);
  const rows = [...all].sort((a, b) => a.rank - b.rank).slice(0, TOP);
  const left = view.progress.total - view.progress.index - 1;
  return (
    <main className={`${s.tv} ${s.boardGrid}`}>
      <h1 className="sr-only">{t.remote.phase.leaderboard}</h1>
      <Fact facts={view.facts} players={view.players} seed={view.progress.index} sub={false} />
      <Board rows={rows} />
      <div className={`${s.meta} num`}>
        <span>{left > 0 ? t.tv.left(left) : t.tv.lastDone}</span>
        <span>{all.length > TOP ? t.tv.others(all.length - TOP, teams) : ''}</span>
      </div>
    </main>
  );
}

export function Board({ rows }: { rows: Row[] }) {
  const ref = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const items = [...el.children] as HTMLElement[];
    const pitch = items.length > 1 ? items[1]!.offsetTop - items[0]!.offsetTop : 0;
    flip(items, pitch, 700, SLIDE_DELAY);
  }, []);
  return (
    <ol className={`${s.board} num`} ref={ref}>
      {rows.map((r) => (
        <BoardRow key={r.id} row={r} />
      ))}
    </ol>
  );
}

function BoardRow({ row: r }: { row: Row }) {
  const score = useCountUp(r.score - r.gained, r.score, SLIDE_DELAY);
  return (
    <li className={s.line} data-delta={r.delta}>
      <span className={s.rk}>{r.rank}</span>
      {r.avatar ? <Avatar emoji={r.avatar} size="lg" color={r.color} /> : <span className={s.teamDot} style={{ background: r.color }} aria-hidden="true" />}
      <span className={s.lineName}>
        <span className={s.lineNameText}>{r.name}</span>
        {(r.streak ?? 0) >= FLAME_FROM && (
          <span className={s.flame} aria-label={t.tv.streakLabel(r.streak!)}><Flame />{r.streak}</span>
        )}
      </span>
      <span className={s.lineGain}>{r.gained > 0 ? `+${formatPoints(r.gained)}` : ''}</span>
      <span className={s.pts}>{formatPoints(score)}</span>
      <span className={`${s.dl} ${r.delta > 0 ? s.up : r.delta < 0 ? s.down : s.same}`} aria-label={t.tv.deltaLabel(r.delta)}>
        {r.delta > 0 ? `▲ ${r.delta}` : r.delta < 0 ? `▼ ${-r.delta}` : '='}
      </span>
    </li>
  );
}

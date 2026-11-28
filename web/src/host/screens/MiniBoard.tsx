import { useLayoutEffect, useRef } from 'react';
import { formatPoints } from '../../i18n/format.ts';
import { t } from '../../i18n/fr.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { useCountUp } from '../../ui/useCountUp.ts';
import { miniBoardSize } from '../board.ts';
import { flip } from '../flip.ts';
import type { Row } from './Leaderboard.tsx';
import s from './screens.module.css';

/**
 * Standings beside the question. On the reveal it plays the change: rows slide to their new place,
 * scores count up and the points just earned pop in, once the suspense delay is over.
 */
export function MiniBoard({ rows, animate, delayMs }: { rows: Row[]; animate: boolean; delayMs: number }) {
  const ref = useRef<HTMLOListElement>(null);
  const top = [...rows].sort((a, b) => a.rank - b.rank).slice(0, miniBoardSize(rows.length));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!animate || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const items = [...el.children] as HTMLElement[];
    const pitch = items.length > 1 ? items[1]!.offsetTop - items[0]!.offsetTop : 0;
    flip(items, pitch, 700, delayMs);
  }, [animate, delayMs]);
  return (
    <aside className={s.mini} aria-label={t.tv.standings}>
      <h2 className={s.miniTitle}>{t.tv.standings}</h2>
      <ol className={`${s.miniList} num`} ref={ref}>
        {top.map((r) => (
          <MiniRow key={r.id} row={r} animate={animate} delayMs={delayMs} />
        ))}
      </ol>
    </aside>
  );
}

function MiniRow({ row, animate, delayMs }: { row: Row; animate: boolean; delayMs: number }) {
  const score = useCountUp(animate ? row.score - row.gained : row.score, row.score, delayMs + 300);
  return (
    <li className={s.miniRow} data-delta={animate ? row.delta : 0}>
      <span className={s.miniRk}>{row.rank}</span>
      {row.avatar ? <Avatar emoji={row.avatar} size="sm" /> : <span className={s.teamDotSm} style={{ background: row.color }} aria-hidden="true" />}
      <span className={s.miniName}>{row.name}</span>
      <span className={s.miniPts}>{formatPoints(score)}</span>
      <span className={s.gain} style={{ animationDelay: `${delayMs}ms` }}>{animate && row.gained > 0 ? `+${formatPoints(row.gained)}` : ''}</span>
    </li>
  );
}

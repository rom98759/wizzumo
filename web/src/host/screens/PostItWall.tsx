import type { CSSProperties } from 'react';
import { t } from '../../i18n/fr.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { ansVars } from '../../ui/Shape.tsx';
import { WALL_RATIO, layoutWall } from '../wall.ts';
import s from './screens.module.css';

export type WallIdea = { id: number; text: string; votes?: number; by?: { name: string; avatar: string }[] };

/** Votes shown as dots on one note; more than that reads as a count. */
const DOTS_SHOWN = 12;
/** All the dots of a ranking are stuck on within this time, the first one a little after the screen appears. */
const DOTS_TOTAL_MS = 2800;
const DOT_STEP_MAX_MS = 160;
const WIN_LEAD_MS = 350;

/** Text size level 1 (big) to 4 (small): by length, and one step down when a single word is long (it cannot wrap). */
const lengthClass = (text: string) => {
  const byLength = text.length <= 12 ? 1 : text.length <= 26 ? 2 : text.length <= 42 ? 3 : 4;
  const longestWord = Math.max(...text.split(/\s+/).map((w) => w.length));
  return Math.min(4, byLength + (longestWord >= 9 ? 1 : 0));
};

/**
 * The ideas as sticky notes on a wall. Notes sit in arrival order (`id`), so the wall looks the same through the
 * idea round, the vote and the result; in the result the votes are stuck on one by one, fewest first, then the
 * most voted note(s) pop forward. `still` draws the end state at once (end-of-game pages).
 */
export function PostItWall({ ideas, mode, still = false, ratio = WALL_RATIO, className }: { ideas: WallIdea[]; mode: 'ideas' | 'vote' | 'result'; still?: boolean; ratio?: number; className?: string }) {
  const order = ideas.slice().sort((a, b) => a.id - b.id);
  const { size, notes } = layoutWall(order.length, ratio);
  const newest = order.length > 0 ? order[order.length - 1]!.id : -1;
  const top = Math.max(0, ...ideas.map((i) => i.votes ?? 0));

  // when each note's first dot lands: fewest votes first, so the suspense ends on the winner
  const total = ideas.reduce((n, i) => n + (i.votes ?? 0), 0);
  const step = total > 0 ? Math.min(DOT_STEP_MAX_MS, DOTS_TOTAL_MS / total) : 0;
  let landed = 0;
  const firstDot = new Map<number, number>();
  for (const i of ideas.slice().sort((a, b) => (a.votes ?? 0) - (b.votes ?? 0) || b.id - a.id)) {
    firstDot.set(i.id, landed);
    landed += i.votes ?? 0;
  }
  const winDelay = Math.round(total * step + WIN_LEAD_MS);

  return (
    <div className={`${s.wallArea} ${className ?? ''}`} data-still={still}>
      {order.length === 0 ? (
        <p className={s.hintBig}>{mode === 'result' ? t.tv.noIdeas : t.tv.wallEmpty}</p>
      ) : (
        <ul className={s.wall} aria-label={t.tv.ideasIn(order.length)} style={{ '--ratio': ratio } as CSSProperties}>
          {order.map((idea, i) => {
            const at = notes[i]!;
            const votes = idea.votes ?? 0;
            const winner = mode === 'result' && top > 0 && votes === top;
            const names = idea.by?.map((b) => b.name).join(', ') ?? '';
            return (
              <li
                key={idea.id}
                className={s.note}
                data-fresh={mode === 'ideas' && idea.id === newest}
                data-winner={winner}
                style={{ left: `${at.left}%`, top: `${at.top}%`, width: `${size}%`, '--tilt': `${at.tilt}deg`, '--win-delay': `${winDelay}ms`, ...ansVars(at.tone) } as CSSProperties}
              >
                <span className={s.noteText} data-len={lengthClass(idea.text)}>{idea.text}</span>
                {mode === 'result' && votes > 0 && (
                  <span className={s.noteDots} aria-hidden="true">
                    {Array.from({ length: Math.min(votes, DOTS_SHOWN) }, (_, k) => (
                      <i key={k} className={s.noteDot} style={{ '--d': `${Math.round((firstDot.get(idea.id)! + k) * step + 200)}ms` } as CSSProperties} />
                    ))}
                    {votes > DOTS_SHOWN && <b className="num">+{votes - DOTS_SHOWN}</b>}
                  </span>
                )}
                {idea.by && idea.by.length > 0 && (
                  <span className={s.noteBy} title={names}>
                    {idea.by.slice(0, 3).map((b, k) => <Avatar key={k} emoji={b.avatar} size="fit" />)}
                  </span>
                )}
                <span className="sr-only">{mode === 'result' ? `${t.tv.ideaVotes(votes)}${names ? `, ${t.tv.ideaBy(names)}` : ''}` : ''}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

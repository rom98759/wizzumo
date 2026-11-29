import { useState } from 'react';
import { t } from '../../i18n/fr.ts';
import { ansVars } from '../../ui/Shape.tsx';
import s from './answers.module.css';

/**
 * The vote round of a brainstorm: the other players' ideas as sticky notes, a touch sticks one of your `votes`
 * dots on a note (a second touch takes it off), « Valider » sends them.
 */
export function VotePad({ ideas, votes, busy, onSubmit }: { ideas: { id: number; text: string }[]; votes: number; busy: boolean; onSubmit: (ids: number[]) => void }) {
  const [picked, setPicked] = useState<number[]>([]);
  if (ideas.length === 0) return <p className={s.voteEmpty}>{t.answer.nothingToVote}</p>;
  const left = Math.max(0, votes - picked.length);
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < votes ? [...p, id] : p));
  return (
    <div className={s.grow}>
      <p className={s.voteLead}>{t.answer.voteLead}</p>
      <ul className={s.notes}>
        {ideas.map((idea, i) => {
          const on = picked.includes(idea.id);
          return (
            <li key={idea.id}>
              <button type="button" className={s.note} style={ansVars(i)} aria-pressed={on} disabled={busy || (!on && left === 0)} onClick={() => toggle(idea.id)}>
                <span className={s.noteText}>{idea.text}</span>
                <span className={s.noteDot} data-on={on} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {/* stays in reach however long the list is */}
      <div className={s.voteBar}>
        <span className={`${s.voteLeft} num`} role="status">{t.answer.votesLeft(left, votes)}</span>
        <button className={s.go} type="button" disabled={picked.length === 0} aria-busy={busy} onClick={() => onSubmit(picked)}>{t.answer.sendVotes(picked.length || votes)}</button>
      </div>
    </div>
  );
}

import type { PublicQuestion } from '../../../../shared/protocol.ts';
import { isOpinionType } from '../../../../shared/quiz.ts';
import { t } from '../../i18n/fr.ts';
import { TypeIcon } from '../../ui/TypeIcon.tsx';
import s from './screens.module.css';

/** What this kind of question asks of the players, in a line. */
export function howTo(q: PublicQuestion): string {
  switch (q.type) {
    case 'quiz':
      return q.multi ? t.tv.howTo.quizMulti : t.tv.howTo.quiz;
    case 'poll':
      return q.multi ? t.tv.howTo.pollMulti : t.tv.howTo.poll;
    case 'word_cloud':
      return t.tv.howTo.word_cloud(q.maxWords);
    case 'brainstorm':
      return t.tv.howTo.brainstorm(q.stage, q.maxIdeas, q.votes);
    default:
      return t.tv.howTo[q.type];
  }
}

/**
 * The kind of question and what to do, with the phone it is done on: big while the players read
 * (`big`), a thin line above the answers once they are open.
 */
export function Instruction({ q, big }: { q: PublicQuestion; big: boolean }) {
  return (
    <div className={s.how} data-big={big}>
      <span className={s.howIcon}><TypeIcon type={q.type} size={big ? 56 : 28} /></span>
      <span className={s.howMode}>{t.tv.modes[q.type]}</span>
      <span className={s.howText}>{howTo(q)} <span className={s.howPhone}>{t.tv.onPhone}</span></span>
      {isOpinionType(q.type) && <span className={s.howChip}>{t.tv.noPoints}</span>}
      <span className={s.howDevice} aria-hidden="true"><TypeIcon type="phone" size={big ? 56 : 28} /></span>
    </div>
  );
}

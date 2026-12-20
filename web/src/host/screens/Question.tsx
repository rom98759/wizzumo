import { useContext, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import type { HostView, PublicQuestion } from '../../../../shared/protocol.ts';
import { FIT, fitLevel, longest, questionFit } from '../../ui/fit.ts';
import { TRUE_FALSE_OPTIONS } from '../../../../shared/quiz.ts';
import { t } from '../../i18n/fr.ts';
import { Shape, tileVars } from '../../ui/Shape.tsx';
import { useCountdown } from '../../ui/useCountdown.ts';
import { slideShape } from '../slideShape.ts';
import { Placed, useMediaLayout } from './Placed.tsx';
import s from './screens.module.css';
import { Board } from './Board.tsx';
import { Instruction } from './Instruction.tsx';
import { PostItWall } from './PostItWall.tsx';
import { TimerSlot } from '../timerSlot.ts';

type Running = Extract<HostView, { phase: 'reading' | 'answering' }>;

export const choiceOptions = (q: PublicQuestion): readonly string[] =>
  q.type === 'true_false' ? TRUE_FALSE_OPTIONS : q.type === 'quiz' || q.type === 'poll' ? q.options : [];

export function Question({ view, timeLimitKey }: { view: Running; timeLimitKey: string }) {
  const q = view.question;
  const left = useCountdown(view.remainingMs, `${view.phase}-${timeLimitKey}`, view.paused);
  // The share of the whole phase still to go: `totalMs` does not change as views are re-sent while players answer.
  const ratio = view.totalMs > 0 ? Math.min(1, left / view.totalMs) : 0;
  const options = choiceOptions(q);
  const place = useMediaLayout(q.media, slideShape(q));
  const slot = useContext(TimerSlot);
  const reading = view.phase !== 'answering';
  // while they read: what kind of question this is, big, with the phone; once open: a thin line above the answers
  const answers = reading ? (
    <Instruction q={q} big />
  ) : (
    <div className={s.answerStack}>
      <Instruction q={q} big={false} />
      {options.length > 0 ? (
        <div className={s.answers} data-fit={fitLevel(longest(options), FIT.tvAnswers)}>
          {options.map((o, i) => (
            <div key={i} className={s.ans} style={tileVars(i)} data-tile="tv">
              <Shape index={i} className={s.shape} />
              <span className={s.ansText}>{o}</span>
            </div>
          ))}
        </div>
      ) : q.type === 'pin' ? (
        // everybody looks at the same map while choosing on their phone
        <Board board={q.board} fill />
      ) : q.type === 'brainstorm' ? (
        <PostItWall ideas={q.ideas} mode={q.stage} ratio={3.4} fill />
      ) : null}
    </div>
  );
  return (
    <main className={`${s.tv} ${s.qGrid}`} data-layout={place.layout}>
      <div className={`${s.meta} num`}>
        <span>{t.progress(view.progress.index + 1, view.progress.total)}</span>
        {/* no players (the editor's preview): nothing to count */}
        <span>{view.phase === 'answering' ? (view.total > 0 ? (q.type === 'brainstorm' && q.stage === 'vote' ? t.tv.voted(view.answered, view.total) : t.tv.answered(view.answered, view.total)) : '') : t.tv.getReady}</span>
      </div>
      <Placed
        media={q.media}
        place={place}
        paused={view.paused}
        muted={view.muted}
        text={<h1 className={s.q} data-fit={q.type === 'brainstorm' && !reading ? Math.max(2, fitLevel(q.question, FIT.tvQuestion)) : questionFit(q.question, 'options' in q ? q.options.length : 0)}>{q.question}</h1>}
        below={answers || null}
      />
      {timerBox(
        slot,
        <div className={s.timer} aria-hidden={view.phase === 'reading'}>
          <div className={s.timerTrack}>
            <div className={view.phase === 'reading' ? s.timerFillReading : s.timerFill} style={{ transform: `scaleX(${ratio})` }} />
          </div>
          <span className={`${s.timerS} num`}>{Math.ceil(left / 1000)}</span>
        </div>,
      )}
    </main>
  );
}

const timerBox = (slot: HTMLElement | null, timer: ReactElement) => (slot ? createPortal(timer, slot) : timer);

import type { HostView, PublicQuestion } from '../../../../shared/protocol.ts';
import { FIT, fitLevel, longest } from '../../ui/fit.ts';
import { TRUE_FALSE_OPTIONS } from '../../../../shared/quiz.ts';
import { t } from '../../i18n/fr.ts';
import { Shape, ansVars } from '../../ui/Shape.tsx';
import { useCountdown } from '../../ui/useCountdown.ts';
import { Media } from './Media.tsx';
import s from './screens.module.css';

type Running = Extract<HostView, { phase: 'reading' | 'answering' }>;

export const choiceOptions = (q: PublicQuestion): readonly string[] =>
  q.type === 'true_false' ? TRUE_FALSE_OPTIONS : q.type === 'quiz' || q.type === 'poll' ? q.options : [];

export function Question({ view, timeLimitKey }: { view: Running; timeLimitKey: string }) {
  const q = view.question;
  const left = useCountdown(view.remainingMs, `${view.phase}-${timeLimitKey}`, view.paused);
  // The bar is relative to the remaining time when the phase started (that's all the view tells us).
  const ratio = view.remainingMs > 0 ? left / view.remainingMs : 0;
  const options = choiceOptions(q);
  return (
    <main className={`${s.tv} ${s.qGrid}`} data-media={q.media?.size}>
      <div className={`${s.meta} num`}>
        <span>{t.progress(view.progress.index + 1, view.progress.total)}</span>
        <span>{view.phase === 'answering' ? t.tv.answered(view.answered, view.total) : t.tv.getReady}</span>
      </div>
      <div className={s.qBody}>
        <h1 className={s.q} data-fit={fitLevel(q.question, FIT.tvQuestion)}>{q.question}</h1>
        <Media media={q.media} paused={view.paused} muted={view.muted} />
      </div>
      {view.phase === 'answering' && options.length > 0 && (
        <div className={s.answers} data-fit={fitLevel(longest(options), FIT.tvAnswers)}>
          {options.map((o, i) => (
            <div key={i} className={s.ans} style={ansVars(i)}>
              <Shape index={i} className={s.shape} />
              {o}
            </div>
          ))}
        </div>
      )}
      {view.phase === 'answering' && q.type !== 'quiz' && q.type !== 'poll' && q.type !== 'true_false' && <p className={s.hintBig}>{t.tv.typeHint[q.type]}</p>}
      <div className={s.timer} aria-hidden={view.phase === 'reading'}>
        <div className={s.timerTrack}>
          <div className={view.phase === 'reading' ? s.timerFillReading : s.timerFill} style={{ transform: `scaleX(${ratio})` }} />
        </div>
        <span className={`${s.timerS} num`}>{Math.ceil(left / 1000)}</span>
      </div>
    </main>
  );
}

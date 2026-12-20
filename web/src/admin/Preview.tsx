import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Quiz } from '../../../shared/quiz.ts';
import { Content } from '../host/screens/Content.tsx';
import { Question } from '../host/screens/Question.tsx';
import { Reveal } from '../host/screens/Reveal.tsx';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { Scaled } from './canvas/Scaled.tsx';
import { useThemeStyles } from '../ui/useTheme.ts';
import { themeAttrs } from '../ui/themeLook.ts';
import { LockIcon } from './SlideList.tsx';
import { previewSteps, stepAt, type PreviewStep } from './preview.ts';
import c from './canvas/canvas.module.css';
import s from './editor.module.css';

/**
 * The quiz as the TV will show it, screen after screen (question, then its correction), without
 * starting a game. Arrows, space or the buttons move; Escape closes, back on the slide last seen.
 */
export function Preview({ quiz, start, onClose }: { quiz: Pick<Quiz, 'title' | 'theme' | 'dark' | 'questions'>; start: number; onClose: (slide: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const steps = useMemo(() => previewSteps(quiz), [quiz]);
  const [at, setAt] = useState(() => stepAt(steps, start));
  const step = steps[at];
  // opened from the quiz list too, where nothing has loaded the quiz's theme yet
  const themeReady = useThemeStyles(quiz.theme);
  const go = (d: number) => setAt((i) => Math.min(steps.length - 1, Math.max(0, i + d)));
  useEffect(() => dialog.current?.showModal(), []);
  const onKey = (e: KeyboardEvent) => {
    const move = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    go(move);
  };
  const kind = step ? (step.view.phase === 'reveal' ? ta.editor.previewKinds.reveal : step.view.phase === 'content' ? ta.editor.previewKinds.content : ta.editor.previewKinds.question) : '';
  return (
    <dialog ref={dialog} className={s.previewDialog} aria-label={ta.editor.previewTitle(quiz.title)} onKeyDown={onKey} onClose={() => onClose(step?.slide ?? start)}>
      <div className={s.previewStage} {...themeAttrs(quiz.theme, quiz.dark)}>
        {step && themeReady && (
          <Scaled w={1280} h={720}>
            <div className={`${c.tv} ${s.previewTv}`}>
              <Screen step={step} key={at} />
            </div>
          </Scaled>
        )}
      </div>
      <div className={s.previewBar}>
        <button className="btn btn-secondary" type="button" disabled={at === 0} onClick={() => go(-1)}>← {ta.editor.previewPrev}</button>
        <p className={`${s.previewWhere} num`} aria-live="polite">
          {step ? `${t.progress(step.slide + 1, quiz.questions.length)} · ${kind}` : ''}
          {step && quiz.questions[step.slide]?.keepPlace && <span className={s.previewLock}><LockIcon /> {ta.editor.keptPlace}</span>}
        </p>
        <button className="btn btn-primary" type="button" autoFocus disabled={at === steps.length - 1} onClick={() => go(1)}>{ta.editor.previewNext} →</button>
        <button className="btn btn-ghost" type="button" onClick={() => dialog.current?.close()}>{ta.editor.previewClose}</button>
      </div>
    </dialog>
  );
}

function Screen({ step }: { step: PreviewStep }) {
  const v = step.view;
  switch (v.phase) {
    case 'reading':
    case 'answering':
      return <Question view={v} timeLimitKey={String(step.slide)} />;
    case 'reveal':
      return <Reveal view={v} />;
    case 'content':
      return <Content view={v} />;
    default:
      return null;
  }
}

import { useRef, useState } from 'react';
import { FIT, fitLevel } from '../ui/fit.ts';
import type { PlayerView } from '../../../shared/protocol.ts';
import { TRUE_FALSE_OPTIONS, isOpinionType, type Answer as AnswerValue } from '../../../shared/quiz.ts';
import { t } from '../i18n/fr.ts';
import { emitAck, type KClient } from '../net/client.ts';
import { useCountdown } from '../ui/useCountdown.ts';
import { answerSummary, buildAnswer, type DraftAnswer } from './answer.ts';
import s from './answers/answers.module.css';
import { OpenText } from './answers/OpenText.tsx';
import { Order } from './answers/Order.tsx';
import { ANSWER_LABELS, IDEA_LABELS, Words } from './answers/Words.tsx';
import { ScaleKeys } from './answers/ScaleKeys.tsx';
import { PinPad } from './answers/PinPad.tsx';
import { VotePad } from './answers/VotePad.tsx';
import { Slider } from './answers/Slider.tsx';
import { Tiles } from './answers/Tiles.tsx';
import { Phone, TimerRing } from './Phone.tsx';
import { TypeIcon } from '../ui/TypeIcon.tsx';

type AnsweringView = Extract<PlayerView, { phase: 'answering' }>;

export function Answer({ view, socket, compact, onSent }: {
  view: AnsweringView;
  socket: KClient;
  compact: boolean;
  onSent: (ms: number, summary: string) => void;
}) {
  const q = view.question;
  const shownAt = useRef(performance.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const left = useCountdown(view.remainingMs, `${view.progress.index}`, view.paused);
  const brainstorm = q.type === 'brainstorm' ? q : null;

  async function send(draft: DraftAnswer) {
    const answer: AnswerValue | null = buildAnswer(q, draft);
    if (!answer || busy) return;
    setBusy(true);
    setError(undefined);
    const r = await emitAck(socket, 'player:answer', { questionIndex: view.progress.index, answer });
    setBusy(false);
    if (r.ok || r.error === 'duplicate') return onSent(performance.now() - shownAt.current, answerSummary(q, answer));
    setError(t.answer.errors[r.error as keyof typeof t.answer.errors] ?? t.answer.errors.generic);
  }

  const choiceType = q.type === 'quiz' || q.type === 'poll' || q.type === 'true_false';
  const hideQuestion = compact && choiceType;

  return (
    // the display choice (question shown or shapes only) is made once, in the waiting room
    <Phone game progress={view.progress} right={<TimerRing left={left} total={view.totalMs} />} me={view.me}>
      <p className={s.mode}><TypeIcon type={q.type} size={20} />{t.tv.modeOf(q)}{isOpinionType(q.type) && <span className={s.modeChip}>{t.tv.noPoints}</span>}</p>
      {!hideQuestion && <h1 className={s.question} data-fit={fitLevel(q.question, FIT.phoneQuestion)}>{q.question}</h1>}
      {(q.type === 'quiz' || q.type === 'poll') && (
        <Tiles options={q.options} multi={q.multi} compact={compact} busy={busy} onSubmit={(choices) => send({ choices })} />
      )}
      {q.type === 'true_false' && <Tiles options={TRUE_FALSE_OPTIONS} multi={false} compact={compact} trueFalse busy={busy} onSubmit={(choices) => send({ choices })} />}
      {q.type === 'slider' && <Slider min={q.min} max={q.max} step={q.step} unit={q.unit} busy={busy} onSubmit={(value) => send({ value })} />}
      {q.type === 'open' && <OpenText maxLength={q.maxLength} busy={busy} onSubmit={(text) => send({ text })} />}
      {q.type === 'order' && <Order items={q.items} busy={busy} onSubmit={(order) => send({ order })} />}
      {q.type === 'pin' && <PinPad board={q.board} busy={busy} onSubmit={(point) => send({ point })} />}
      {q.type === 'scale' && <ScaleKeys scale={q.scale} low={q.low} high={q.high} busy={busy} onSubmit={(value) => send({ value })} />}
      {q.type === 'word_cloud' && <Words max={q.maxWords} maxLength={q.maxLength} busy={busy} onSubmit={(words) => send({ words })} />}
      {brainstorm?.stage === 'ideas' && <Words max={brainstorm.maxIdeas} maxLength={brainstorm.maxLength} labels={brainstorm.votes === 0 ? ANSWER_LABELS : IDEA_LABELS} busy={busy} onSubmit={(ideas) => send({ ideas })} />}
      {brainstorm?.stage === 'vote' && <VotePad ideas={brainstorm.ideas} votes={brainstorm.votes} busy={busy} onSubmit={(votes) => send({ votes })} />}
      {error && <p className={s.error} role="alert">{error}</p>}
    </Phone>
  );
}

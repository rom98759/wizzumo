import type { Question } from '../../../../shared/quiz.ts';
import { LIMITS } from '../../../../shared/validation.ts';
import { TRUE_FALSE_OPTIONS } from '../../../../shared/quiz.ts';
import { t } from '../../i18n/fr.ts';
import { ta } from '../../i18n/frAdmin.ts';
import a from '../../player/answers/answers.module.css';
import { OpenText } from '../../player/answers/OpenText.tsx';
import { Order } from '../../player/answers/Order.tsx';
import { ANSWER_LABELS, IDEA_LABELS, Words } from '../../player/answers/Words.tsx';
import { ScaleKeys } from '../../player/answers/ScaleKeys.tsx';
import { PinPad } from '../../player/answers/PinPad.tsx';
import { Slider } from '../../player/answers/Slider.tsx';
import { Tiles } from '../../player/answers/Tiles.tsx';
import { Phone } from '../../player/Phone.tsx';
import { Status } from '../../player/Status.tsx';
import c from './canvas.module.css';

const noop = () => {};
const orPlaceholder = (values: string[], label: (n: number) => string) => values.map((v, i) => v.trim() || label(i + 1));

/** What a player's phone shows for this slide, drawn with the player's own components. */
export function PhoneSlide({ q, index, total }: { q: Question; index: number; total: number }) {
  const progress = { index, total };
  return (
    <div className={c.phoneScreen}>
      {q.type === 'content' ? (
        <Status title={t.status.content} progress={progress} />
      ) : (
        <Phone progress={progress} right={<span className="num">{q.timeLimit}&nbsp;s</span>}>
          <h1 className={a.question}>{q.question.trim() || ta.editor.questionPlaceholder}</h1>
          {(q.type === 'quiz' || q.type === 'poll') && (
            <Tiles options={orPlaceholder(q.options, ta.editor.option)} multi={q.type === 'quiz' ? q.correct.length > 1 : q.allowMultiple} compact={false} busy={false} onSubmit={noop} />
          )}
          {q.type === 'true_false' && <Tiles options={TRUE_FALSE_OPTIONS} multi={false} compact={false} trueFalse busy={false} onSubmit={noop} />}
          {q.type === 'slider' && Number.isFinite(q.min) && Number.isFinite(q.max) && q.max > q.min && q.step > 0 && (
            <Slider key={`${q.min}-${q.max}-${q.step}`} min={q.min} max={q.max} step={q.step} unit={q.unit} busy={false} onSubmit={noop} />
          )}
          {q.type === 'open' && <OpenText maxLength={LIMITS.openAnswer} busy={false} onSubmit={noop} />}
          {q.type === 'pin' && <PinPad key={JSON.stringify(q.board)} board={q.board} busy={false} onSubmit={noop} />}
          {q.type === 'scale' && <ScaleKeys scale={q.scale} low={q.low} high={q.high} busy={false} onSubmit={noop} />}
          {q.type === 'word_cloud' && <Words key={q.maxWords} max={q.maxWords} maxLength={LIMITS.cloudWord} busy={false} onSubmit={noop} />}
          {q.type === 'brainstorm' && <Words key={q.maxIdeas} max={q.maxIdeas} maxLength={LIMITS.idea} labels={q.votes === 0 ? ANSWER_LABELS : IDEA_LABELS} busy={false} onSubmit={noop} />}
          {q.type === 'order' && <Order key={q.items.join('\n')} items={orPlaceholder(q.items, ta.editor.item)} busy={false} onSubmit={noop} />}
        </Phone>
      )}
    </div>
  );
}

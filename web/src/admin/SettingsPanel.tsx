import type { ReactNode } from 'react';
import { isOpinion, type Question, type QuestionType } from '../../../shared/quiz.ts';
import { LIMITS } from '../../../shared/validation.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { fieldError } from './editor.ts';
import { Check, NumberField, TextField } from './form.tsx';
import { SCALES } from '../../../shared/scale.ts';
import { MAP_IDS, defaultRadius, onMap } from '../../../shared/pin.ts';

/** circle sizes offered, as multiples of the board's default */
const RADIUS_STEPS = [0.5, 1, 2] as const;
import s from './editor.module.css';

import { OWN_SETTINGS, cardOf, type CardId } from './sidePanel.ts';
import { TypePicker, cardHelp } from './TypePicker.tsx';
const TIMES = [10, 20, 30, 60];
const READ_TIMES = [0, 3, 5];
const VOTE_TIMES = [15, 30, 60];

/** One row of mutually exclusive choices; the active one is pressed. */
export function Pills<V extends string | number>({ label, value, options, format, onChange }: { label: string; value: V; options: readonly V[]; format: (v: V) => string; onChange: (v: V) => void }) {
  return (
    <div className={s.field} role="group" aria-label={label}>
      <span className={s.label} aria-hidden="true">{label}</span>
      <div className={s.pills}>
        {options.map((o) => (
          <button key={String(o)} className={s.pill} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>{format(o)}</button>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel({ q, index, issues, patch, setType, image, onBoardImage }: {
  q: Question;
  index: number;
  issues: ValidationIssue[];
  patch: (changes: Record<string, unknown>) => void;
  setType: (card: CardId) => void;
  image: ReactNode;
  onBoardImage: () => void;
}) {
  const err = (field: string) => fieldError(issues, index, field);
  return (
    <div className={s.settingsBody}>
      <section className={s.block} aria-label={ta.editor.blocks.question}>
        <h3 className={s.blockTitle}>{ta.editor.blocks.question}</h3>
        <TypePicker value={cardOf(q)} side="left" onPick={setType} />
        <span className={s.help}>{cardHelp(cardOf(q))}</span>
        {q.type !== 'content' && (
          <>
            <Pills label={q.type === 'brainstorm' && q.votes > 0 ? ta.editor.ideaTime : ta.editor.timeLimit} value={TIMES.includes(q.timeLimit) ? q.timeLimit : -1} options={[...TIMES, -1]} format={(v) => (v === -1 ? ta.editor.otherTime : ta.editor.seconds(v))} onChange={(v) => patch({ timeLimit: v === -1 ? (TIMES.includes(q.timeLimit) ? 45 : q.timeLimit) : v })} />
            {!TIMES.includes(q.timeLimit) && (
              <NumberField name={`questions.${index}.timeLimit`} label={ta.editor.timeLimitCustom} value={q.timeLimit} min={LIMITS.timeLimit[0]} max={LIMITS.timeLimit[1]} step={1} error={err('timeLimit')} onChange={(v) => patch({ timeLimit: v })} />
            )}
            {isOpinion(q) ? (
              <p className={s.help}>{ta.editor.noPoints}</p>
            ) : (
              <Pills label={ta.editor.points} value={q.points} options={[0, 1, 2] as const} format={(v) => ta.editor.pointsOptions[v]} onChange={(v) => patch({ points: v })} />
            )}
            <Pills label={ta.editor.readTime} value={q.readTime} options={READ_TIMES.includes(q.readTime) ? READ_TIMES : [...READ_TIMES, q.readTime]} format={(v) => (v === 0 ? ta.editor.readTimeNone : ta.editor.seconds(v))} onChange={(v) => patch({ readTime: v })} />
          </>
        )}
      </section>
      {OWN_SETTINGS.has(q.type) && !(q.type === 'brainstorm' && q.votes === 0) && (
        <section className={s.block} aria-label={ta.editor.types[q.type]}>
          <h3 className={s.blockTitle}>{ta.editor.types[q.type]}</h3>
        {q.type === 'slider' && (
          <div className={s.grid2}>
            <NumberField name={`questions.${index}.step`} label={ta.editor.step} value={q.step} error={err('step')} min={0} onChange={(v) => patch({ step: v })} />
            <NumberField name={`questions.${index}.margin`} label={ta.editor.margin} help={ta.editor.marginHelp} value={q.margin} error={err('margin')} min={0} onChange={(v) => patch({ margin: v })} />
          </div>
        )}
        {q.type === 'slider' && (
          <>
            <Pills label={ta.editor.sliderOutside} value={q.strict ? 'zero' : 'fade'} options={['fade', 'zero'] as const} format={(v) => ta.editor.sliderOutsideOptions[v]} onChange={(v) => patch({ strict: v === 'zero' })} />
            <p className={s.help}>{ta.editor.sliderOutsideHelp[q.strict ? 'zero' : 'fade']}</p>
          </>
        )}
        {q.type === 'order' && (
          <>
            <Pills label={ta.editor.orderScoring} value={q.partial ? 'partial' : 'all'} options={['all', 'partial'] as const} format={(v) => ta.editor.orderScoringOptions[v]} onChange={(v) => patch({ partial: v === 'partial' })} />
            <p className={s.help}>{ta.editor.orderScoringHelp[q.partial ? 'partial' : 'all']}</p>
          </>
        )}
        {q.type === 'quiz' && <Check label={ta.editor.shuffleAnswers} help={ta.editor.shuffleAnswersHelp} checked={q.shuffleAnswers} onChange={(v) => patch({ shuffleAnswers: v })} />}
        {q.type === 'word_cloud' && (
          <Pills label={ta.editor.maxWords} value={q.maxWords} options={[1, 2, 3] as const} format={String} onChange={(v) => patch({ maxWords: v })} />
        )}
        {q.type === 'brainstorm' && (
          <>
            <Pills label={ta.editor.maxIdeas} value={q.maxIdeas} options={[1, 2, 3] as const} format={String} onChange={(v) => patch({ maxIdeas: v })} />
            <Pills label={ta.editor.brainstormVotes} value={q.votes} options={[1, 2, 3, 4, 5] as const} format={String} onChange={(v) => patch({ votes: v })} />
            <Pills label={ta.editor.voteTime} value={q.voteTime} options={VOTE_TIMES.includes(q.voteTime) ? VOTE_TIMES : [...VOTE_TIMES, q.voteTime].sort((a, b) => a - b)} format={ta.editor.seconds} onChange={(v) => patch({ voteTime: v })} />
          </>
        )}
        {q.type === 'scale' && (
          <>
            <Pills label={ta.editor.scale} value={q.scale} options={SCALES} format={(v) => ta.editor.scaleOptions[v] ?? v} onChange={(v) => patch({ scale: v })} />
            <TextField name={`questions.${index}.low`} label={ta.editor.scaleLow} help={ta.editor.scaleLabelHelp} value={q.low} maxLength={LIMITS.scaleLabel} error={err('low')} onChange={(v) => patch({ low: v })} />
            <TextField name={`questions.${index}.high`} label={ta.editor.scaleHigh} value={q.high} maxLength={LIMITS.scaleLabel} error={err('high')} onChange={(v) => patch({ high: v })} />
          </>
        )}
        {q.type === 'pin' && (
          <>
            <Pills
              label={ta.editor.pinBoard}
              value={q.board.kind === 'map' ? q.board.map : 'image'}
              options={[...MAP_IDS, 'image'] as const}
              format={(v) => ta.editor.pinBoards[v] ?? v}
              onChange={(v) => {
                if (v === 'image') return onBoardImage();
                patch(onMap(v));
              }}
            />
            {q.board.kind === 'image' && (
              <div className={s.inlineBtns}>
                <button className="btn btn-secondary btn-sm" type="button" onClick={onBoardImage}>{ta.editor.pinChangeImage}</button>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => patch(onMap('france'))}>{ta.editor.pinRemoveImage}</button>
              </div>
            )}
            {!q.opinion && (
              <>
                <Pills
                  label={ta.editor.pinRadius}
                  value={q.radius}
                  options={RADIUS_STEPS.map((k) => defaultRadius(q.board) * k)}
                  format={(v) => t.tv.pinDistance(v, q.board.kind === 'map' ? 'km' : '%')}
                  onChange={(v) => patch({ radius: v })}
                />
                <TextField name={`questions.${index}.label`} label={ta.editor.pinLabel} help={ta.editor.pinLabelHelp} value={q.label} maxLength={LIMITS.pinLabel} error={err('label')} onChange={(v) => patch({ label: v })} />
              </>
            )}
          </>
        )}
        {q.type === 'poll' && <Check label={ta.editor.allowMultiple} checked={q.allowMultiple} onChange={(v) => patch({ allowMultiple: v })} />}
        </section>
      )}
      {q.type !== 'pin' && (
        <section className={s.block} aria-label={ta.editor.blocks.media}>
          <h3 className={s.blockTitle}>{ta.editor.blocks.media}</h3>
          {image}
        </section>
      )}
      <section className={s.block} aria-label={ta.editor.blocks.place}>
        <h3 className={s.blockTitle}>{ta.editor.blocks.place}</h3>
        <Check label={ta.editor.keepPlace} help={ta.editor.keepPlaceHelp} checked={q.keepPlace === true} onChange={(v) => patch({ keepPlace: v })} />
      </section>
    </div>
  );
}

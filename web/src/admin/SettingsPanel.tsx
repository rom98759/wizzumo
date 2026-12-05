import { useState, type ReactNode } from 'react';
import { isOpinionType, type Question, type QuestionType } from '../../../shared/quiz.ts';
import { LIMITS } from '../../../shared/validation.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { fieldError } from './editor.ts';
import { Check, NumberField, TextField } from './form.tsx';
import { SCALES } from '../../../shared/scale.ts';
import { MAPS, MAP_IDS, defaultRadius } from '../../../shared/pin.ts';

/** circle sizes offered, as multiples of the board's default */
const RADIUS_STEPS = [0.5, 1, 2] as const;
import { useConfirmFocus } from './useConfirmFocus.ts';
import s from './editor.module.css';

import { OWN_SETTINGS, TYPE_ORDER } from './sidePanel.ts';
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
  setType: (type: QuestionType) => void;
  image: ReactNode;
  onBoardImage: () => void;
}) {
  const err = (field: string) => fieldError(issues, index, field);
  return (
    <div className={s.settingsBody}>
      <section className={s.block} aria-label={t.editor.blocks.question}>
        <h3 className={s.blockTitle}>{t.editor.blocks.question}</h3>
        <div className={s.field} role="group" aria-label={t.editor.type}>
          <span className={s.label} aria-hidden="true">{t.editor.type}</span>
          <div className={s.types}>
            {TYPE_ORDER.map((type) => (
              <button key={type} className={s.typeBtn} type="button" aria-pressed={q.type === type} onClick={() => setType(type)}>{t.editor.types[type]}</button>
            ))}
          </div>
          <span className={s.help}>{t.editor.typeHelp[q.type]}</span>
        </div>
        {q.type !== 'content' && (
          <>
            <Pills label={q.type === 'brainstorm' ? t.editor.ideaTime : t.editor.timeLimit} value={TIMES.includes(q.timeLimit) ? q.timeLimit : -1} options={[...TIMES, -1]} format={(v) => (v === -1 ? t.editor.otherTime : t.editor.seconds(v))} onChange={(v) => patch({ timeLimit: v === -1 ? (TIMES.includes(q.timeLimit) ? 45 : q.timeLimit) : v })} />
            {!TIMES.includes(q.timeLimit) && (
              <NumberField name={`questions.${index}.timeLimit`} label={t.editor.timeLimitCustom} value={q.timeLimit} min={LIMITS.timeLimit[0]} max={LIMITS.timeLimit[1]} step={1} error={err('timeLimit')} onChange={(v) => patch({ timeLimit: v })} />
            )}
            {isOpinionType(q.type) ? (
              <p className={s.help}>{t.editor.noPoints}</p>
            ) : (
              <Pills label={t.editor.points} value={q.points} options={[0, 1, 2] as const} format={(v) => t.editor.pointsOptions[v]} onChange={(v) => patch({ points: v })} />
            )}
            <Pills label={t.editor.readTime} value={q.readTime} options={READ_TIMES.includes(q.readTime) ? READ_TIMES : [...READ_TIMES, q.readTime]} format={(v) => (v === 0 ? t.editor.readTimeNone : t.editor.seconds(v))} onChange={(v) => patch({ readTime: v })} />
          </>
        )}
      </section>
      {OWN_SETTINGS.has(q.type) && (
        <section className={s.block} aria-label={t.editor.types[q.type]}>
          <h3 className={s.blockTitle}>{t.editor.types[q.type]}</h3>
        {q.type === 'slider' && (
          <div className={s.grid2}>
            <NumberField name={`questions.${index}.step`} label={t.editor.step} value={q.step} error={err('step')} min={0} onChange={(v) => patch({ step: v })} />
            <NumberField name={`questions.${index}.margin`} label={t.editor.margin} help={t.editor.marginHelp} value={q.margin} error={err('margin')} min={0} onChange={(v) => patch({ margin: v })} />
          </div>
        )}
        {q.type === 'quiz' && <Check label={t.editor.shuffleAnswers} checked={q.shuffleAnswers} onChange={(v) => patch({ shuffleAnswers: v })} />}
        {q.type === 'word_cloud' && (
          <Pills label={t.editor.maxWords} value={q.maxWords} options={[1, 2, 3] as const} format={String} onChange={(v) => patch({ maxWords: v })} />
        )}
        {q.type === 'brainstorm' && (
          <>
            <Pills label={t.editor.maxIdeas} value={q.maxIdeas} options={[1, 2, 3] as const} format={String} onChange={(v) => patch({ maxIdeas: v })} />
            <Pills label={t.editor.brainstormVotes} value={q.votes} options={[1, 2, 3, 4, 5] as const} format={String} onChange={(v) => patch({ votes: v })} />
            <Pills label={t.editor.voteTime} value={q.voteTime} options={VOTE_TIMES.includes(q.voteTime) ? VOTE_TIMES : [...VOTE_TIMES, q.voteTime].sort((a, b) => a - b)} format={t.editor.seconds} onChange={(v) => patch({ voteTime: v })} />
          </>
        )}
        {q.type === 'scale' && (
          <>
            <Pills label={t.editor.scale} value={q.scale} options={SCALES} format={(v) => t.editor.scaleOptions[v] ?? v} onChange={(v) => patch({ scale: v })} />
            <TextField name={`questions.${index}.low`} label={t.editor.scaleLow} help={t.editor.scaleLabelHelp} value={q.low} maxLength={LIMITS.scaleLabel} error={err('low')} onChange={(v) => patch({ low: v })} />
            <TextField name={`questions.${index}.high`} label={t.editor.scaleHigh} value={q.high} maxLength={LIMITS.scaleLabel} error={err('high')} onChange={(v) => patch({ high: v })} />
          </>
        )}
        {q.type === 'pin' && (
          <>
            <Pills
              label={t.editor.pinBoard}
              value={q.board.kind === 'map' ? q.board.map : 'image'}
              options={[...MAP_IDS, 'image'] as const}
              format={(v) => t.editor.pinBoards[v] ?? v}
              onChange={(v) => {
                if (v === 'image') return onBoardImage();
                // a new map: the right answer and the circle start again in the middle, at the map's size
                patch({ board: { kind: 'map', map: v }, target: { x: 0.5, y: 0.5 }, radius: MAPS[v].radius });
              }}
            />
            {q.board.kind === 'image' && <button className="btn btn-secondary btn-sm" type="button" onClick={onBoardImage}>{t.editor.pinChangeImage}</button>}
            <Pills
              label={t.editor.pinRadius}
              value={q.radius}
              options={RADIUS_STEPS.map((k) => defaultRadius(q.board) * k)}
              format={(v) => t.tv.pinDistance(v, q.board.kind === 'map' ? 'km' : '%')}
              onChange={(v) => patch({ radius: v })}
            />
            <TextField name={`questions.${index}.label`} label={t.editor.pinLabel} help={t.editor.pinLabelHelp} value={q.label} maxLength={LIMITS.pinLabel} error={err('label')} onChange={(v) => patch({ label: v })} />
          </>
        )}
        {q.type === 'poll' && <Check label={t.editor.allowMultiple} checked={q.allowMultiple} onChange={(v) => patch({ allowMultiple: v })} />}
        </section>
      )}
      {q.type !== 'pin' && (
        <section className={s.block} aria-label={t.editor.blocks.media}>
          <h3 className={s.blockTitle}>{t.editor.blocks.media}</h3>
          {image}
        </section>
      )}
      <section className={s.block} aria-label={t.editor.blocks.place}>
        <h3 className={s.blockTitle}>{t.editor.blocks.place}</h3>
        <Check label={t.editor.keepPlace} help={t.editor.keepPlaceHelp} checked={q.keepPlace === true} onChange={(v) => patch({ keepPlace: v })} />
      </section>
    </div>
  );
}

function ArrowIcon({ down }: { down?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={down ? 'M12 5v14m-6-6 6 6 6-6' : 'M12 19V5m-6 6 6-6 6 6'} />
    </svg>
  );
}

/** Always visible under the properties: move, duplicate, delete (the last one asks first, in place). */
export function SettingsFooter({ index, total, onMove, onDuplicate, onDelete }: {
  index: number;
  total: number;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const focus = useConfirmFocus(confirm);
  if (confirm) {
    return (
      <div className={s.confirm} role="group" aria-label={t.editor.deleteAsk}>
        <span>{t.editor.deleteAsk}</span>
        <div className={s.inlineBtns}>
          <button className="btn btn-danger btn-sm" type="button" onClick={() => { setConfirm(false); onDelete(); }}>{t.admin.delete}</button>
          <button ref={focus.cancel} className="btn btn-secondary btn-sm" type="button" onClick={() => setConfirm(false)}>{t.editor.cancel}</button>
        </div>
      </div>
    );
  }
  return (
    <>
      {/* the same as dragging the thumbnail, for keyboards and fingers */}
      <div className={s.inlineBtns} role="group" aria-label={t.editor.moveSlide}>
        <button className="btn btn-secondary btn-sm btn-icon" type="button" disabled={index === 0} aria-label={t.editor.slideUp} title={t.editor.slideUp} onClick={() => onMove(-1)}><ArrowIcon /></button>
        <button className="btn btn-secondary btn-sm btn-icon" type="button" disabled={index === total - 1} aria-label={t.editor.slideDown} title={t.editor.slideDown} onClick={() => onMove(1)}><ArrowIcon down /></button>
      </div>
      <button className="btn btn-secondary btn-sm" type="button" onClick={onDuplicate}>{t.editor.duplicate}</button>
      <button ref={focus.ask} className={`btn btn-ghost btn-sm ${s.deleteBtn}`} type="button" onClick={() => setConfirm(true)}>{t.editor.delete}</button>
    </>
  );
}

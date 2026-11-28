import type { Question } from '../../../shared/quiz.ts';
import { LIMITS } from '../../../shared/validation.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { Shape, ansVars } from '../ui/Shape.tsx';
import { fieldError } from './editor.ts';
import { NumberField, TextField } from './form.tsx';
import s from './editor.module.css';

type Patch = (changes: Record<string, unknown>) => void;
type Props = { q: Question; index: number; issues: ValidationIssue[]; patch: Patch };

const LIST_LIMITS = { options: [2, 6], accepted: [1, LIMITS.openAccepted], items: [3, 6] } as const;

export function SlideEditor({ q, index, issues, patch }: Props) {
  const err = (field: string) => fieldError(issues, index, field);
  return (
    <div className={s.slide}>
      <p className={s.typeHelp}>{t.editor.typeHelp[q.type]}</p>
      {q.type === 'content' ? (
        <>
          <TextField name={`questions.${index}.title`} label={t.editor.slideTitle} value={q.title} big maxLength={LIMITS.contentTitle} error={err('title')} onChange={(v) => patch({ title: v })} />
          <TextField name={`questions.${index}.body`} label={t.editor.body} value={q.body} multiline maxLength={LIMITS.body} error={err('body')} onChange={(v) => patch({ body: v })} />
        </>
      ) : (
        <TextField
          name={`questions.${index}.question`}
          label={q.type === 'true_false' ? t.editor.statement : t.editor.question}
          placeholder={t.editor.questionPlaceholder}
          value={q.question}
          big
          multiline
          maxLength={LIMITS.question}
          error={err('question')}
          onChange={(v) => patch({ question: v })}
        />
      )}
      <Answers q={q} index={index} issues={issues} patch={patch} />
    </div>
  );
}

function Answers({ q, index, issues, patch }: Props) {
  const err = (field: string) => fieldError(issues, index, field);
  switch (q.type) {
    case 'quiz': {
      const toggle = (i: number) => {
        const next = q.correct.includes(i) ? q.correct.filter((x) => x !== i) : [...q.correct, i].sort((a, b) => a - b);
        patch({ correct: next });
      };
      return (
        <ListEditor
          kind="options"
          label={t.editor.options}
          values={q.options}
          itemLabel={t.editor.option}
          addLabel={t.editor.addOption}
          issues={issues}
          index={index}
          listError={err('options') ?? err('correct')}
          shapes
          correct={q.correct}
          onToggle={toggle}
          onChange={(options, removed) => patch({ options, correct: remap(q.correct, removed) })}
        />
      );
    }
    case 'poll':
      return (
        <ListEditor kind="options" label={t.editor.options} values={q.options} itemLabel={t.editor.option} addLabel={t.editor.addOption} issues={issues} index={index} listError={err('options')} shapes onChange={(options) => patch({ options })} />
      );
    case 'true_false':
      return (
        <fieldset className={s.group}>
          <legend className={s.label}>{t.editor.trueFalseAnswer}</legend>
          <div className={s.tfRow}>
            {(['Vrai', 'Faux'] as const).map((label, i) => (
              <label key={label} className={s.tfChoice} style={ansVars(i)} data-on={q.correct === i}>
                <input type="radio" name={`questions.${index}.correct`} checked={q.correct === i} onChange={() => patch({ correct: i })} />
                <Shape index={i} className={s.shapeSm} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      );
    case 'slider':
      return (
        <div className={s.grid3}>
          <NumberField name={`questions.${index}.min`} label={t.editor.min} value={q.min} error={err('min')} onChange={(v) => patch({ min: v })} />
          <NumberField name={`questions.${index}.max`} label={t.editor.max} value={q.max} error={err('max')} onChange={(v) => patch({ max: v })} />
          <NumberField name={`questions.${index}.step`} label={t.editor.step} value={q.step} error={err('step')} min={0} onChange={(v) => patch({ step: v })} />
          <NumberField name={`questions.${index}.correct`} label={t.editor.target} value={q.correct} error={err('correct')} onChange={(v) => patch({ correct: v })} />
          <NumberField name={`questions.${index}.margin`} label={t.editor.margin} help={t.editor.marginHelp} value={q.margin} error={err('margin')} min={0} onChange={(v) => patch({ margin: v })} />
          <TextField name={`questions.${index}.unit`} label={t.editor.unit} help={t.editor.unitHelp} value={q.unit} maxLength={LIMITS.unit} error={err('unit')} onChange={(v) => patch({ unit: v })} />
        </div>
      );
    case 'open':
      return (
        <ListEditor kind="accepted" label={t.editor.accepted} values={q.accepted} itemLabel={t.editor.acceptedOne} addLabel={t.editor.addAccepted} issues={issues} index={index} listError={err('accepted')} onChange={(accepted) => patch({ accepted })} />
      );
    case 'order':
      return (
        <ListEditor kind="items" label={t.editor.items} values={q.items} itemLabel={t.editor.item} addLabel={t.editor.addItem} issues={issues} index={index} listError={err('items')} movable onChange={(items) => patch({ items })} />
      );
    case 'content':
      return null;
  }
}

/** Correct indices follow their answer when an earlier answer is removed. */
function remap(correct: number[], removed: number | null): number[] {
  if (removed === null) return correct;
  return correct.filter((i) => i !== removed).map((i) => (i > removed ? i - 1 : i));
}

function ListEditor(props: {
  kind: keyof typeof LIST_LIMITS;
  label: string;
  values: string[];
  itemLabel: (n: number) => string;
  addLabel: string;
  issues: ValidationIssue[];
  index: number;
  listError: string | undefined;
  shapes?: boolean;
  movable?: boolean;
  correct?: number[];
  onToggle?: (i: number) => void;
  onChange: (values: string[], removed: number | null) => void;
}) {
  const { kind, values, onChange } = props;
  const [min, max] = LIST_LIMITS[kind];
  const set = (i: number, v: string) => onChange(values.map((x, j) => (j === i ? v : x)), null);
  const move = (i: number, d: -1 | 1) => {
    const next = [...values];
    [next[i], next[i + d]] = [next[i + d]!, next[i]!];
    onChange(next, null);
  };
  return (
    <fieldset className={s.group}>
      <legend className={s.label}>{props.label}</legend>
      <ol className={s.list}>
        {values.map((v, i) => {
          const error = fieldError(props.issues, props.index, `${kind}.${i}`);
          return (
            <li key={i} className={s.listRow}>
              {props.shapes ? (
                <span className={s.chip} style={ansVars(i)} aria-hidden="true"><Shape index={i} className={s.shapeSm} /></span>
              ) : (
                <span className={`${s.rowNum} num`} aria-hidden="true">{i + 1}</span>
              )}
              <div className={s.rowField}>
                <TextField name={`questions.${props.index}.${kind}.${i}`} label={props.itemLabel(i + 1)} hideLabel value={v} maxLength={kind === 'accepted' ? LIMITS.openAnswer : LIMITS.option} error={error} onChange={(x) => set(i, x)} />
              </div>
              {props.correct && (
                <label className={s.correctToggle} data-on={props.correct.includes(i)}>
                  <input type="checkbox" name={`questions.${props.index}.correct`} checked={props.correct.includes(i)} onChange={() => props.onToggle?.(i)} />
                  {t.editor.correct}
                </label>
              )}
              {props.movable && (
                <span className={s.moveBtns}>
                  <button className="btn btn-ghost btn-sm" type="button" disabled={i === 0} aria-label={`${t.editor.moveUp} : ${props.itemLabel(i + 1)}`} onClick={() => move(i, -1)}>↑</button>
                  <button className="btn btn-ghost btn-sm" type="button" disabled={i === values.length - 1} aria-label={`${t.editor.moveDown} : ${props.itemLabel(i + 1)}`} onClick={() => move(i, 1)}>↓</button>
                </span>
              )}
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                disabled={values.length <= min}
                aria-label={`${t.editor.remove} : ${props.itemLabel(i + 1)}`}
                onClick={() => onChange(values.filter((_, j) => j !== i), i)}
              >
                {t.editor.remove}
              </button>
            </li>
          );
        })}
      </ol>
      {props.listError && <p className={s.err} role="alert">{props.listError}</p>}
      {values.length < max && (
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => onChange([...values, ''], null)}>{props.addLabel}</button>
      )}
    </fieldset>
  );
}

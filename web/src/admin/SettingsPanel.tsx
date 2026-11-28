import { useState, type ReactNode } from 'react';
import type { Question, QuestionType } from '../../../shared/quiz.ts';
import { LIMITS } from '../../../shared/validation.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { fieldError } from './editor.ts';
import { Check, NumberField, SelectField } from './form.tsx';
import s from './editor.module.css';

export const TYPE_ORDER: QuestionType[] = ['quiz', 'true_false', 'poll', 'slider', 'open', 'order', 'content'];
const typeOptions = TYPE_ORDER.map((value) => ({ value, label: t.editor.types[value] }));
const pointOptions = (['0', '1', '2'] as const).map((value) => ({ value, label: t.editor.pointsOptions[Number(value) as 0 | 1 | 2] }));

export function SettingsPanel({ q, index, issues, patch, setType, onDuplicate, onDelete, image }: {
  q: Question;
  index: number;
  issues: ValidationIssue[];
  patch: (changes: Record<string, unknown>) => void;
  setType: (type: QuestionType) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  image: ReactNode;
}) {
  const [confirm, setConfirm] = useState(false);
  const err = (field: string) => fieldError(issues, index, field);
  return (
    <aside className={s.settings} aria-label={t.editor.settings}>
      <h2 className={s.panelTitle}>{t.editor.settings}</h2>
      <SelectField label={t.editor.type} value={q.type} options={typeOptions} onChange={setType} />
      {q.type !== 'content' && (
        <>
          <NumberField name={`questions.${index}.timeLimit`} label={t.editor.timeLimit} value={q.timeLimit} min={LIMITS.timeLimit[0]} max={LIMITS.timeLimit[1]} step={1} error={err('timeLimit')} onChange={(v) => patch({ timeLimit: v })} />
          <NumberField name={`questions.${index}.readTime`} label={t.editor.readTime} help={t.editor.readTimeHelp} value={q.readTime} min={LIMITS.readTime[0]} max={LIMITS.readTime[1]} step={1} error={err('readTime')} onChange={(v) => patch({ readTime: v })} />
          {q.type !== 'poll' && (
            <SelectField label={t.editor.points} value={String(q.points) as '0' | '1' | '2'} options={pointOptions} onChange={(v) => patch({ points: Number(v) })} />
          )}
        </>
      )}
      {q.type === 'quiz' && <Check label={t.editor.shuffleAnswers} checked={q.shuffleAnswers} onChange={(v) => patch({ shuffleAnswers: v })} />}
      {q.type === 'poll' && <Check label={t.editor.allowMultiple} checked={q.allowMultiple} onChange={(v) => patch({ allowMultiple: v })} />}
      {image}
      <div className={s.slideActions}>
        <button className="btn btn-secondary btn-sm" type="button" onClick={onDuplicate}>{t.editor.duplicate}</button>
        {confirm ? (
          <div className={s.confirm} role="group" aria-label={t.editor.deleteAsk}>
            <span>{t.editor.deleteAsk}</span>
            <button className="btn btn-danger btn-sm" type="button" onClick={() => { setConfirm(false); onDelete(); }}>{t.admin.delete}</button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => setConfirm(false)}>{t.editor.cancel}</button>
          </div>
        ) : (
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setConfirm(true)}>{t.editor.delete}</button>
        )}
      </div>
    </aside>
  );
}

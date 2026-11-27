import { useState, type FormEvent } from 'react';
import { t } from '../../i18n/fr.ts';
import { Field } from '../../ui/Field.tsx';
import s from './answers.module.css';

export function OpenText({ maxLength, busy, onSubmit }: { maxLength: number; busy: boolean; onSubmit: (text: string) => void }) {
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) onSubmit(text);
  };
  return (
    <form className={s.grow} onSubmit={submit}>
      <Field label={t.answer.openLabel} help={t.answer.openHelp(maxLength)} maxLength={maxLength} autoComplete="off" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={!text.trim()} aria-busy={busy}>{t.answer.validate}</button>
    </form>
  );
}

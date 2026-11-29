import { useState, type FormEvent } from 'react';
import { t } from '../../i18n/fr.ts';
import { Field } from '../../ui/Field.tsx';
import s from './answers.module.css';

/**
 * Up to `max` words for the cloud: Enter (or « Ajouter ») keeps a word as a chip, « Envoyer » sends the chips
 * plus whatever is still typed. With one word allowed it is a plain field.
 */
export function Words({ max, maxLength, busy, onSubmit }: { max: number; maxLength: number; busy: boolean; onSubmit: (words: string[]) => void }) {
  const [words, setWords] = useState<string[]>([]);
  const [text, setText] = useState('');
  const typed = text.trim();
  const all = typed ? [...words, typed] : words;
  const canAdd = max > 1 && typed !== '' && words.length + 1 < max;
  const add = () => {
    if (!canAdd) return;
    setWords([...words, typed]);
    setText('');
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (all.length > 0) onSubmit(all.slice(0, max));
  };
  return (
    <form className={s.grow} onSubmit={submit}>
      <Field
        label={max > 1 ? t.answer.wordsLabel(max) : t.answer.wordLabel}
        help={t.answer.openHelp(maxLength)}
        maxLength={maxLength}
        autoComplete="off"
        autoFocus
        enterKeyHint={canAdd ? 'next' : 'send'}
        value={text}
        disabled={words.length >= max}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && canAdd) {
            e.preventDefault();
            add();
          }
        }}
      />
      {max > 1 && (
        <div className={s.words}>
          {words.map((w, i) => (
            <button key={`${w}-${i}`} type="button" className={s.wordChip} aria-label={t.answer.removeWord(w)} onClick={() => setWords(words.filter((_, j) => j !== i))}>
              {w} <span aria-hidden="true">×</span>
            </button>
          ))}
          {canAdd && <button type="button" className={s.wordAdd} onClick={add}>+ {t.answer.addWord}</button>}
        </div>
      )}
      <button className={s.go} type="submit" disabled={all.length === 0} aria-busy={busy}>
        {max > 1 ? t.answer.sendWords(Math.min(all.length, max), max) : t.answer.validate}
      </button>
    </form>
  );
}

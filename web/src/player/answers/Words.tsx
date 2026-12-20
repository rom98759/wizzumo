import { useState, type FormEvent } from 'react';
import { t } from '../../i18n/fr.ts';
import { Field } from '../../ui/Field.tsx';
import { enterHint } from '../answer.ts';
import s from './answers.module.css';

type Labels = { one: string; many: (max: number) => string; help: (n: number) => string; add: string; remove: (w: string) => string; send: (n: number, max: number) => string; validate: string };
export const WORD_LABELS: Labels = { one: t.answer.wordLabel, many: t.answer.wordsLabel, help: t.answer.openHelp, add: t.answer.addWord, remove: t.answer.removeWord, send: t.answer.sendWords, validate: t.answer.validate };
export const ANSWER_LABELS: Labels = { one: t.answer.answerLabel, many: t.answer.ideasLabel, help: (n) => `${t.answer.answerHelp} ${t.answer.openHelp(n)}`, add: t.answer.addIdea, remove: t.answer.removeIdea, send: t.answer.sendIdeas, validate: t.answer.validate };
export const IDEA_LABELS: Labels = { one: t.answer.ideaLabel, many: t.answer.ideasLabel, help: (n) => `${t.answer.ideaHelp} ${t.answer.openHelp(n)}`, add: t.answer.addIdea, remove: t.answer.removeIdea, send: t.answer.sendIdeas, validate: t.answer.validate };

/**
 * Up to `max` words for the cloud: Enter (or « Ajouter ») keeps a word as a chip, « Envoyer » sends the chips
 * plus whatever is still typed. With one word allowed it is a plain field.
 */
export function Words({ max, maxLength, busy, onSubmit, labels = WORD_LABELS }: { max: number; maxLength: number; busy: boolean; onSubmit: (words: string[]) => void; labels?: Labels }) {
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
        label={max > 1 ? labels.many(max) : labels.one}
        help={labels.help(maxLength)}
        maxLength={maxLength}
        autoComplete="off"
        autoFocus
        enterKeyHint={enterHint(max, words.length)}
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
            <button key={`${w}-${i}`} type="button" className={s.wordChip} aria-label={labels.remove(w)} onClick={() => setWords(words.filter((_, j) => j !== i))}>
              {w} <span aria-hidden="true">×</span>
            </button>
          ))}
          {canAdd && <button type="button" className={s.wordAdd} onClick={add}>+ {labels.add}</button>}
        </div>
      )}
      <button className={s.go} type="submit" disabled={all.length === 0} aria-busy={busy}>
        {max > 1 ? labels.send(Math.min(all.length, max), max) : labels.validate}
      </button>
    </form>
  );
}

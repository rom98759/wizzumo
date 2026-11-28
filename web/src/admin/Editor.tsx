import { useEffect, useMemo, useReducer, useState } from 'react';
import { THEME_IDS } from '../../../shared/themes.ts';
import { LIMITS, validateQuiz } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { api } from '../net/api.ts';
import type { AdminPage } from '../router.ts';
import { editorReducer, issuesBySlide, newQuestion, visibleIssues, type Draft, type EditorState } from './editor.ts';
import { Check, SelectField, TextField } from './form.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';
import { SlideEditor } from './SlideEditor.tsx';
import { SlideList } from './SlideList.tsx';
import s from './editor.module.css';

const themeOptions = THEME_IDS.map((value) => ({ value, label: t.themes[value] }));
const blank = (): Draft => ({ title: '', theme: 'neutre', shuffleQuestions: false, questions: [newQuestion('quiz')] });

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready' };

export function Editor({ id, go }: { id: string | null; go: (page: AdminPage, replace?: boolean) => void }) {
  const [state, dispatch] = useReducer(editorReducer, null, (): EditorState => ({ draft: blank(), selected: 0 }));
  const [load, setLoad] = useState<Load>(id ? { kind: 'loading' } : { kind: 'ready' });
  // Errors show under a field once it has been touched, so a new quiz does not open as a wall of red.
  // Thumbnails always count every problem.
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  const touch = (e: { target: EventTarget }) => {
    const name = (e.target as HTMLInputElement).name;
    if (name && !touched.has(name)) setTouched(new Set(touched).add(name));
  };

  useEffect(() => {
    if (!id) return;
    void api.quiz(id).then((r) => {
      if (!r.ok) return setLoad({ kind: 'error' });
      const { id: _id, ...draft } = r.data;
      dispatch({ type: 'load', draft });
      setLoad({ kind: 'ready' });
    });
  }, [id]);

  const { draft, selected } = state;
  const validation = useMemo(() => validateQuiz(draft), [draft]);
  const issues = validation.ok ? [] : validation.issues;
  const grouped = useMemo(() => issuesBySlide(issues), [issues]);
  const shown = useMemo(() => visibleIssues(issues, touched), [issues, touched]);
  const titleError = shown.find((i) => i.path === 'title')?.message;
  const quizLevel = grouped.quiz.filter((i) => i.path !== 'title');
  const q = draft.questions[selected];

  const back = (
    <a
      className="btn btn-ghost btn-sm"
      href="/admin"
      onClick={(e) => {
        e.preventDefault();
        go({ view: 'list' });
      }}
    >
      ← {t.editor.back}
    </a>
  );

  if (load.kind !== 'ready') {
    return (
      <main className={s.state}>
        {back}
        {load.kind === 'loading' ? <p className={s.help}>{t.loading}</p> : <p className={s.alert} role="alert">{t.editor.loadFailed}</p>}
      </main>
    );
  }

  return (
    <div className={s.editor} onBlurCapture={touch} onChangeCapture={touch}>
      <div>
      <header className={s.top}>
        {back}
        <div className={s.titleField}>
          <TextField name="title" label={t.editor.quizTitle} placeholder={t.editor.quizTitlePlaceholder} value={draft.title} maxLength={LIMITS.title} error={titleError} onChange={(v) => dispatch({ type: 'title', value: v })} />
        </div>
        <SelectField label={t.editor.theme} value={draft.theme} options={themeOptions} onChange={(v) => dispatch({ type: 'theme', value: v })} />
        <Check label={t.editor.shuffle} checked={draft.shuffleQuestions} onChange={(v) => dispatch({ type: 'shuffle', value: v })} />
      </header>
      {quizLevel.length > 0 && (
        <p className={s.alert} role="alert">{quizLevel.map((i) => i.message).join(' ')}</p>
      )}
      </div>
      <div className={s.body}>
        <SlideList
          questions={draft.questions}
          selected={selected}
          issues={grouped.slides}
          onSelect={(index) => dispatch({ type: 'select', index })}
          onMove={(from, to) => dispatch({ type: 'move', from, to })}
          onAdd={(kind) => dispatch({ type: 'add', kind })}
        />
        <main className={s.canvas}>
          {q && <SlideEditor key={selected} q={q} index={selected} issues={shown} patch={(changes) => dispatch({ type: 'patch', index: selected, changes })} />}
        </main>
        {q && (
          <SettingsPanel
            q={q}
            index={selected}
            issues={shown}
            patch={(changes) => dispatch({ type: 'patch', index: selected, changes })}
            setType={(kind) => dispatch({ type: 'type', index: selected, kind })}
            onDuplicate={() => dispatch({ type: 'duplicate', index: selected })}
            onDelete={() => dispatch({ type: 'remove', index: selected })}
            image={null}
          />
        )}
      </div>
    </div>
  );
}

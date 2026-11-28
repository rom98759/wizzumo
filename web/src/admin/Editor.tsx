import { useEffect, useMemo, useReducer, useState } from 'react';
import { THEME_IDS } from '../../../shared/themes.ts';
import { LIMITS, validateQuiz } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { api } from '../net/api.ts';
import type { AdminPage } from '../router.ts';
import { ModeToggle } from '../ui/ModeToggle.tsx';
import { useThemeStyles } from '../ui/useTheme.ts';
import { editorReducer, issuesBySlide, newQuestion, visibleIssues, type Draft, type EditorState } from './editor.ts';
import { Check, SelectField } from './form.tsx';
import { ImageField, MediaPicker } from './MediaPicker.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';
import { FoldButton, SlideList } from './SlideList.tsx';
import { PANELS_KEY, readPanels, type Panels } from './canvas/model.ts';
import { PhoneSlide } from './canvas/PhoneSlide.tsx';
import { Scaled } from './canvas/Scaled.tsx';
import { TvSlide } from './canvas/TvSlide.tsx';
import type { LocalDraft } from './autosave.ts';
import { useAutosave } from './useAutosave.ts';
import s from './editor.module.css';

const themeOptions = THEME_IDS.map((value) => ({ value, label: t.themes[value] }));
const blank = (): Draft => ({ title: '', theme: 'neutre', shuffleQuestions: false, questions: [newQuestion('quiz')] });
// The preview is laid out at these sizes, the same as a 1280×720 TV and a common phone.
const TV = { w: 1280, h: 720 };
const PHONE = { w: 390, h: 780 };

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready' };

export function Editor({ id, go }: { id: string | null; go: (page: AdminPage, replace?: boolean) => void }) {
  const [state, dispatch] = useReducer(editorReducer, null, (): EditorState => ({ draft: blank(), selected: 0 }));
  const [load, setLoad] = useState<Load>(id ? { kind: 'loading' } : { kind: 'ready' });
  // The draft as it came from the server (or the blank new quiz): autosave skips it, restore compares to it.
  const [loaded, setLoaded] = useState<Draft | null>(() => (id ? null : state.draft));
  const [restore, setRestore] = useState<LocalDraft | null>(null);
  const [view, setView] = useState<'tv' | 'phone'>('tv');
  const [picking, setPicking] = useState(false);
  const [panels, setPanels] = useState<Panels>(() => readPanels(localStorage.getItem(PANELS_KEY)));
  const fold = (key: keyof Panels) => {
    const next = { ...panels, [key]: !panels[key] };
    localStorage.setItem(PANELS_KEY, JSON.stringify(next));
    setPanels(next);
  };
  // Errors show on a field once it has been touched, so a new quiz does not open as a wall of red.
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
      setLoaded(draft);
      setLoad({ kind: 'ready' });
    });
  }, [id]);

  const { draft, selected } = state;
  const themeReady = useThemeStyles(draft.theme);
  const validation = useMemo(() => validateQuiz(draft), [draft]);
  const issues = validation.ok ? [] : validation.issues;
  const grouped = useMemo(() => issuesBySlide(issues), [issues]);
  const shown = useMemo(() => visibleIssues(issues, touched), [issues, touched]);
  const titleError = shown.find((i) => i.path === 'title')?.message;
  const quizLevel = grouped.quiz.filter((i) => i.path !== 'title');
  const save = useAutosave(id, draft, validation.ok, loaded);

  // Unsaved work from a previous visit (closed tab, server down) is offered back, never applied silently.
  useEffect(() => {
    if (!loaded) return;
    const local = save.localDraft();
    if (local && JSON.stringify(local.draft) !== JSON.stringify(loaded)) setRestore(local);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the quiz is loaded
  }, [loaded]);
  const q = draft.questions[selected];
  const patch = (changes: Record<string, unknown>) => dispatch({ type: 'patch', index: selected, changes });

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

  const playable = save.savedId !== null && save.status !== 'pending' && save.status !== 'saving' && validation.ok;
  const columns = `${panels.slides ? '15rem' : '3.5rem'} minmax(0, 1fr) ${panels.settings ? '20rem' : '3.5rem'}`;

  return (
    <div className={s.editor} onBlurCapture={touch} onChangeCapture={touch}>
      <div>
        <header className={s.top}>
          {back}
          <input
            className={s.titleInput}
            name="title"
            aria-label={t.editor.quizTitle}
            placeholder={t.editor.quizTitlePlaceholder}
            value={draft.title}
            maxLength={LIMITS.title}
            aria-invalid={!!titleError}
            title={titleError}
            onChange={(e) => dispatch({ type: 'title', value: e.target.value })}
          />
          <p className={s.saveStatus} data-status={save.status} role="status">
            {t.editor.status[save.status]}
            {(save.status === 'error' || save.status === 'offline') && (
              <button className="btn btn-secondary btn-sm" type="button" onClick={save.retry}>{t.editor.retry}</button>
            )}
          </p>
          <div className={s.topTools}>
            <SelectField label={t.editor.theme} hideLabel value={draft.theme} options={themeOptions} onChange={(v) => dispatch({ type: 'theme', value: v })} />
            <Check label={t.editor.shuffle} checked={draft.shuffleQuestions} onChange={(v) => dispatch({ type: 'shuffle', value: v })} />
            <div className={s.seg} role="group" aria-label={t.editor.preview}>
              <button type="button" aria-pressed={view === 'tv'} onClick={() => setView('tv')}>{t.editor.tv}</button>
              <button type="button" aria-pressed={view === 'phone'} onClick={() => setView('phone')}>{t.editor.phone}</button>
            </div>
            <ModeToggle />
            {playable ? (
              <a className="btn btn-primary btn-sm" href={`/host?quiz=${encodeURIComponent(save.savedId!)}`}>{t.admin.play}</a>
            ) : (
              <button className="btn btn-primary btn-sm" type="button" disabled title={t.editor.playLater}>{t.admin.play}</button>
            )}
          </div>
        </header>
        {titleError && <p className={s.alert} role="alert">{t.admin.titleLabel} : {titleError}</p>}
        {restore && (
          <div className={s.restore} role="alert">
            <span>{t.editor.restoreAsk(new Date(restore.savedAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }))}</span>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => { dispatch({ type: 'load', draft: restore.draft }); setRestore(null); }}>{t.editor.restore}</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => { save.dropLocal(); setRestore(null); }}>{t.editor.discard}</button>
          </div>
        )}
        {quizLevel.length > 0 && <p className={s.alert} role="alert">{quizLevel.map((i) => i.message).join(' ')}</p>}
      </div>
      <div className={s.body} style={{ gridTemplateColumns: columns }}>
        {panels.slides ? (
          <SlideList
            questions={draft.questions}
            theme={draft.theme}
            selected={selected}
            issues={grouped.slides}
            onSelect={(index) => dispatch({ type: 'select', index })}
            onMove={(from, to) => dispatch({ type: 'move', from, to })}
            onAdd={() => dispatch({ type: 'add', kind: 'quiz' })}
            onFold={() => fold('slides')}
          />
        ) : (
          <div className={s.rail}>
            <FoldButton side="left" open={false} label={t.editor.unfoldSlides} onClick={() => fold('slides')} />
            <span className={`${s.railText} num`}>{selected + 1} / {draft.questions.length}</span>
          </div>
        )}
        <main className={s.stage}>
          {q && themeReady && (
            <div className={s.stageSlide} data-theme={draft.theme}>
              {view === 'tv' ? (
                <Scaled w={TV.w} h={TV.h}>
                  <TvSlide key={selected} q={q} index={selected} total={draft.questions.length} issues={shown} patch={patch} onImage={() => setPicking(true)} />
                </Scaled>
              ) : (
                <Scaled w={PHONE.w} h={PHONE.h}>
                  <PhoneSlide key={selected} q={q} index={selected} total={draft.questions.length} />
                </Scaled>
              )}
            </div>
          )}
          <p className={s.stageHint}>{view === 'tv' ? t.editor.tvHint[q?.type ?? 'quiz'] : t.editor.phoneHint}</p>
        </main>
        {q && panels.settings ? (
          <SettingsPanel
            q={q}
            index={selected}
            issues={shown}
            patch={patch}
            setType={(kind) => dispatch({ type: 'type', index: selected, kind })}
            onDuplicate={() => dispatch({ type: 'duplicate', index: selected })}
            onDelete={() => dispatch({ type: 'remove', index: selected })}
            onFold={() => fold('settings')}
            image={<ImageField media={q.media} onChange={(media) => patch({ media })} />}
          />
        ) : (
          <div className={`${s.rail} ${s.railRight}`}>
            <FoldButton side="right" open={false} label={t.editor.unfoldSettings} onClick={() => fold('settings')} />
          </div>
        )}
      </div>
      {picking && (
        <MediaPicker
          onClose={() => setPicking(false)}
          onPick={(url) => {
            patch({ media: { type: 'image', url } });
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { api, type QuizSummary } from '../net/api.ts';
import type { AdminPage } from '../router.ts';
import { SelectField, TextField } from './form.tsx';
import { copyTitle, findQuizzes, IMPORT_MAX_BYTES, importError, issueLines, type QuizSort } from './quizzes.ts';
import s from './admin.module.css';
import { LaunchDialog } from '../ui/LaunchDialog.tsx';
import { startGame } from '../ui/openGame.ts';
import { Preview } from './Preview.tsx';
import type { Quiz } from '../../../shared/quiz.ts';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; quizzes: QuizSummary[] };
type Notice = { kind: 'ok'; text: string } | { kind: 'error'; text: string; lines?: string[] };

export function QuizList({ go }: { go: (page: AdminPage) => void }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [launching, setLaunching] = useState<QuizSummary | null>(null);
  const [previewing, setPreviewing] = useState<Quiz | null>(null);
  const [sort, setSort] = useState<QuizSort>('recent');

  const load = () => {
    void api.quizzes().then((r) => setState(r.ok ? { kind: 'ready', quizzes: r.data } : { kind: 'error' }));
  };
  useEffect(load, []);

  // The confirm replaces the row's buttons: keep the focus on the row instead of losing it to the page.
  const lastConfirm = useRef<string | null>(null);
  useEffect(() => {
    const at = (attr: string, id: string) => document.querySelector<HTMLElement>(`[${attr}="${CSS.escape(id)}"]`);
    if (confirmId) at('data-cancel', confirmId)?.focus();
    else if (lastConfirm.current) (at('data-delete', lastConfirm.current) ?? document.querySelector<HTMLElement>('main h1'))?.focus();
    lastConfirm.current = confirmId;
  }, [confirmId]);

  const importFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setNotice(null);
    if (f.size > IMPORT_MAX_BYTES) return setNotice({ kind: 'error', text: ta.admin.importFailed(f.name), lines: [ta.admin.importTooBig] });
    let data: unknown;
    try {
      data = JSON.parse(await f.text());
    } catch {
      return setNotice({ kind: 'error', text: ta.admin.importNotJson(f.name) });
    }
    setBusy('import');
    const r = await api.importQuiz(data);
    setBusy(null);
    if (r.ok) {
      setNotice({ kind: 'ok', text: ta.admin.imported(r.data.title) });
      return load();
    }
    setNotice({ kind: 'error', text: ta.admin.importFailed(f.name), lines: r.issues ? issueLines(r.issues) : [importError(r.status)] });
  };

  const preview = async (id: string) => {
    setBusy(`preview-${id}`);
    const r = await api.quiz(id);
    setBusy(null);
    if (!r.ok) return setNotice({ kind: 'error', text: ta.admin.actionFailed });
    setPreviewing(r.data);
  };

  const duplicate = async (id: string) => {
    setBusy(id);
    const r = await api.quiz(id);
    const copy = r.ok ? await api.createQuiz({ ...r.data, id: undefined, title: copyTitle(r.data.title) }) : r;
    setBusy(null);
    if (!copy.ok) return setNotice({ kind: 'error', text: ta.admin.actionFailed });
    setNotice({ kind: 'ok', text: ta.admin.duplicated(copy.data.title) });
    load();
  };

  const remove = async (id: string) => {
    setBusy(id);
    const r = await api.deleteQuiz(id);
    setBusy(null);
    setConfirmId(null);
    if (!r.ok) return setNotice({ kind: 'error', text: ta.admin.actionFailed });
    load();
  };

  const actions = (
    <div className={s.actions}>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void importFile(e)} />
      <button className="btn btn-secondary" type="button" aria-busy={busy === 'import'} onClick={() => file.current?.click()}>{ta.admin.import}</button>
      <button className="btn btn-primary" type="button" onClick={() => go({ view: 'new' })}>{ta.admin.newQuiz}</button>
    </div>
  );

  const shown = state.kind === 'ready' ? findQuizzes(state.quizzes, query, sort) : [];

  return (
    <main className={s.page}>
      <div className={s.pageHead}>
        <h1 className={s.h1} tabIndex={-1}>{ta.admin.quizzesTitle}</h1>
        {actions}
      </div>

      {notice && (
        <div className={notice.kind === 'ok' ? s.success : s.alert} role={notice.kind === 'ok' ? 'status' : 'alert'}>
          <p>{notice.text}</p>
          {notice.kind === 'error' && notice.lines && (
            <ul className={s.issueList}>
              {notice.lines.map((l, i) => <li key={i}>{l}</li>)}
            </ul>
          )}
        </div>
      )}

      {state.kind === 'loading' && <p className={s.muted}>{t.loading}</p>}
      {state.kind === 'error' && (
        <div className={s.stack}>
          <p className={s.alert} role="alert">{t.picker.error}</p>
          <button className="btn btn-secondary" type="button" onClick={load}>{t.picker.retry}</button>
        </div>
      )}
      {state.kind === 'ready' && state.quizzes.length === 0 && <p className={s.empty}>{ta.admin.empty}</p>}
      {state.kind === 'ready' && state.quizzes.length > 0 && (
        <div className={s.listTools}>
          <TextField label={ta.admin.search} hideLabel placeholder={ta.admin.searchPlaceholder} value={query} onChange={setQuery} name="search" />
          <SelectField
            label={ta.admin.sort}
            hideLabel
            value={sort}
            options={[{ value: 'recent', label: ta.admin.sortRecent }, { value: 'title', label: ta.admin.sortTitle }]}
            onChange={setSort}
          />
        </div>
      )}
      {shown.length === 0 && query.trim() !== '' && <p className={s.muted} role="status">{ta.admin.noMatch(query.trim())}</p>}
      {shown.length > 0 && (
        <ul className={s.quizRows}>
          {shown.map((q) => (
            <li key={q.id} className={s.quizRow}>
              <div className={s.quizInfo}>
                <a
                  className={s.quizName}
                  href={`/admin/quiz/${encodeURIComponent(q.id)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    go({ view: 'edit', id: q.id });
                  }}
                >
                  {q.title}
                </a>
                <span className={`${s.muted} num`}>{t.picker.count(q.questionCount)} · {t.themes[q.theme]}</span>
              </div>
              {confirmId === q.id ? (
                <div className={s.rowActions} role="group" aria-label={ta.admin.deleteAsk(q.title)}>
                  <span className={s.confirmText}>{ta.admin.deleteAsk(q.title)}</span>
                  <button className="btn btn-danger btn-sm" type="button" aria-busy={busy === q.id} onClick={() => void remove(q.id)}>{ta.admin.delete}</button>
                  <button className="btn btn-secondary btn-sm" type="button" data-cancel={q.id} onClick={() => setConfirmId(null)}>{t.lobby.cancel}</button>
                </div>
              ) : (
                <div className={s.rowActions}>
                  <button className="btn btn-secondary btn-sm" type="button" aria-label={ta.admin.named(ta.admin.play, q.title)} onClick={() => setLaunching(q)}>{ta.admin.play}</button>
                  <button className="btn btn-ghost btn-sm" type="button" aria-label={ta.admin.named(ta.editor.previewAll, q.title)} aria-busy={busy === `preview-${q.id}`} onClick={() => void preview(q.id)}>{ta.editor.previewAll}</button>
                  <button className="btn btn-ghost btn-sm" type="button" aria-label={ta.admin.named(ta.admin.edit, q.title)} onClick={() => go({ view: 'edit', id: q.id })}>{ta.admin.edit}</button>
                  <button className="btn btn-ghost btn-sm" type="button" aria-label={ta.admin.named(ta.admin.duplicate, q.title)} aria-busy={busy === q.id} onClick={() => void duplicate(q.id)}>{ta.admin.duplicate}</button>
                  <a className="btn btn-ghost btn-sm" href={api.exportUrl(q.id)} aria-label={ta.admin.named(ta.admin.export, q.title)} download>{ta.admin.export}</a>
                  <button className="btn btn-ghost btn-sm" type="button" data-delete={q.id} aria-label={ta.admin.named(ta.admin.delete, q.title)} onClick={() => setConfirmId(q.id)}>{ta.admin.delete}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {previewing && <Preview quiz={previewing} start={0} onClose={() => setPreviewing(null)} />}
      {launching && <LaunchDialog quizTitle={launching.title} offerScreens onLaunch={async (o, join, screen) => { const error = await startGame(launching.id, o, join, screen); if (!error) setLaunching(null); return error; }} onClose={() => setLaunching(null)} />}
    </main>
  );
}

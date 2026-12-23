import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { api, type QuizSummary } from '../net/api.ts';
import type { AdminPage } from '../router.ts';
import { SelectField, TextField } from './form.tsx';
import { copyTitle, findQuizzes, foldersOf, inFolder, IMPORT_MAX_BYTES, importError, issueLines, modifiedLabel, type QuizSort } from './quizzes.ts';
import s from './admin.module.css';
import { LaunchDialog } from '../ui/LaunchDialog.tsx';
import { startGame } from '../ui/openGame.ts';
import { FolderDialog } from './FolderDialog.tsx';
import { Preview } from './Preview.tsx';
import type { Quiz } from '../../../shared/quiz.ts';
import { Scaled } from './canvas/Scaled.tsx';
import { TvSlide } from './canvas/TvSlide.tsx';
import { useThemeStyles } from '../ui/useTheme.ts';
import { themeAttrs } from '../ui/themeLook.ts';

const FOLDER_KEY = 'kl:folder';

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
  const [filing, setFiling] = useState<QuizSummary | null>(null);
  // kept for the tab: coming back from the editor lands in the same folder
  const [folder, setFolderState] = useState<string | null>(() => sessionStorage.getItem(FOLDER_KEY));
  const setFolder = (f: string | null) => {
    setFolderState(f);
    if (f === null) sessionStorage.removeItem(FOLDER_KEY);
    else sessionStorage.setItem(FOLDER_KEY, f);
  };

  const all = state.kind === 'ready' ? state.quizzes : [];
  const load = () => {
    return api.quizzes().then((r) => setState(r.ok ? { kind: 'ready', quizzes: r.data } : { kind: 'error' }));
  };
  useEffect(() => void load(), []);

  // The confirm replaces the row's buttons: keep the focus on the row instead of losing it to the page.
  const lastConfirm = useRef<string | null>(null);
  useEffect(() => {
    const at = (attr: string, id: string) => document.querySelector<HTMLElement>(`[${attr}="${CSS.escape(id)}"]`);
    if (confirmId) at('data-cancel', confirmId)?.focus();
    else if (lastConfirm.current) (at('data-delete', lastConfirm.current) ?? document.querySelector<HTMLElement>('main h1'))?.focus();
    lastConfirm.current = confirmId;
  }, [confirmId]);

  /** The imported title, or what to show when the file is refused. */
  const importOne = async (f: File): Promise<string | Extract<Notice, { kind: 'error' }>> => {
    const refused = (lines: string[]) => ({ kind: 'error' as const, text: ta.admin.importFailed(f.name), lines });
    if (f.size > IMPORT_MAX_BYTES) return refused([ta.admin.importTooBig]);
    let data: unknown;
    try {
      data = JSON.parse(await f.text());
    } catch {
      return { kind: 'error', text: ta.admin.importNotJson(f.name) };
    }
    const r = await api.importQuiz(data);
    return r.ok ? r.data.title : refused(r.issues ? issueLines(r.issues) : [importError(r.status)]);
  };
  const importFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setNotice(null);
    setBusy('import');
    const titles: string[] = [];
    let error: Notice | null = null;
    for (const f of files) {
      const r = await importOne(f);
      if (typeof r === 'string') titles.push(r);
      else error ??= r;
    }
    setBusy(null);
    setNotice(error ?? { kind: 'ok', text: titles.length === 1 ? ta.admin.imported(titles[0]!) : ta.admin.importedMany(titles.length) });
    if (titles.length > 0) void load();
  };
  const [dropping, setDropping] = useState(false);
  const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');
  const drop = {
    onDragOver: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDropping(true);
    },
    // fires for every child crossed too: only leaving the page area counts
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false);
    },
    onDrop: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDropping(false);
      void importFiles([...e.dataTransfer.files]);
    },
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
    const home = all.find((q) => q.id === id)?.folder;
    if (copy.ok && home) await api.setFolder(copy.data.id, home);
    setBusy(null);
    if (!copy.ok) return setNotice({ kind: 'error', text: ta.admin.actionFailed });
    setNotice({ kind: 'ok', text: ta.admin.duplicated(copy.data.title) });
    void load();
  };

  const remove = async (id: string) => {
    setBusy(id);
    const r = await api.deleteQuiz(id);
    setBusy(null);
    setConfirmId(null);
    if (!r.ok) return setNotice({ kind: 'error', text: ta.admin.actionFailed });
    void load();
  };

  const moveTo = async (quiz: QuizSummary, to: string | null): Promise<string | null> => {
    const r = await api.setFolder(quiz.id, to);
    if (!r.ok) return ta.admin.actionFailed;
    await load();
    setFiling(null);
    setNotice({ kind: 'ok', text: to ? ta.folders.moved(quiz.title, to) : ta.folders.removed(quiz.title) });
    return null;
  };

  const actions = (
    <div className={s.actions}>
      <input ref={file} type="file" accept="application/json,.json" multiple hidden onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; void importFiles(files); }} />
      <button className="btn btn-secondary" type="button" aria-busy={busy === 'import'} onClick={() => file.current?.click()}>{ta.admin.import}</button>
      <button className="btn btn-primary" type="button" onClick={() => go({ view: 'new' })}>{ta.admin.newQuiz}</button>
    </div>
  );

  const folders = foldersOf(all);
  const scoped = inFolder(all, folder);
  // the folder left empty shows every quiz: the pressed filter must say so
  const active = scoped === all ? null : folder;
  const shown = findQuizzes(scoped, query, sort);

  return (
    <main className={s.page} data-dropping={dropping} {...drop}>
      {dropping && <p className={s.dropHint}>{ta.admin.dropHere}</p>}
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
      {folders.length > 0 && (
        <div className={s.folders} role="group" aria-label={ta.folders.filter}>
          <FolderPill label={ta.folders.all} count={all.length} on={active === null} onClick={() => setFolder(null)} />
          {folders.map((f) => <FolderPill key={f.name} label={f.name} count={f.count} on={active === f.name} onClick={() => setFolder(f.name)} />)}
          {all.some((q) => q.folder === null) && <FolderPill label={ta.folders.none} count={all.filter((q) => q.folder === null).length} on={active === ''} onClick={() => setFolder('')} />}
        </div>
      )}
      {shown.length === 0 && query.trim() !== '' && (
        <div className={s.stack}>
          <p className={s.muted} role="status">{ta.admin.noMatch(query.trim())}</p>
          {active !== null && findQuizzes(all, query, sort).length > 0 && (
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => setFolder(null)}>{ta.folders.searchAll}</button>
          )}
        </div>
      )}
      {shown.length > 0 && (
        <ul className={s.quizRows}>
          {shown.map((q) => (
            <li key={q.id} className={s.quizRow}>
              <QuizThumb quiz={q} busy={busy === `preview-${q.id}`} onOpen={() => void preview(q.id)} />
              <div className={s.quizInfo}>
                <a
                  className={s.quizName}
                  href={`/admin/quiz/${encodeURIComponent(q.id)}`}
                  title={q.title}
                  onClick={(e) => {
                    e.preventDefault();
                    go({ view: 'edit', id: q.id });
                  }}
                >
                  {q.title}
                </a>
                <span className={`${s.muted} num`}>{t.picker.count(q.questionCount)} · {modifiedLabel(q.updatedAt)}{q.folder && active === null ? ` · ${q.folder}` : ''}</span>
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
                  <MoreMenu id={q.id} label={ta.admin.moreFor(q.title)}>
                    {(close) => (
                      <>
                        <button className={s.menuItem} type="button" role="menuitem" aria-busy={busy === q.id} onClick={() => { close(); void duplicate(q.id); }}>{ta.admin.duplicate}</button>
                        <button className={s.menuItem} type="button" role="menuitem" onClick={() => { close(); setFiling(q); }}>{ta.folders.move}</button>
                        <a className={s.menuItem} role="menuitem" href={api.exportUrl(q.id)} download onClick={close}>{ta.admin.export}</a>
                        <button className={s.menuItem} type="button" role="menuitem" data-danger onClick={() => { close(); setConfirmId(q.id); }}>{ta.admin.delete}</button>
                      </>
                    )}
                  </MoreMenu>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {previewing && <Preview quiz={previewing} start={0} onClose={() => setPreviewing(null)} />}
      {filing && <FolderDialog quizTitle={filing.title} current={filing.folder} folders={folders.map((f) => f.name)} onPick={(to) => moveTo(filing, to)} onClose={() => setFiling(null)} />}
      {launching && <LaunchDialog quizTitle={launching.title} offerScreens onLaunch={async (o, join, screen) => { const error = await startGame(launching.id, o, join, screen); if (!error) setLaunching(null); return error; }} onClose={() => setLaunching(null)} />}
    </main>
  );
}

function FolderPill({ label, count, on, onClick }: { label: string; count: number; on: boolean; onClick: () => void }) {
  return (
    <button className={`btn btn-secondary btn-sm ${s.folder}`} type="button" aria-pressed={on} onClick={onClick}>
      {label} <span className={`${s.folderCount} num`}>{count}</span>
    </button>
  );
}

const THUMB_W = 144;
const noop = () => {};

/** The quiz's first slide in its own theme; a click opens the preview. */
function QuizThumb({ quiz, busy, onOpen }: { quiz: QuizSummary; busy: boolean; onOpen: () => void }) {
  const ready = useThemeStyles(quiz.theme);
  return (
    <button className={s.quizThumb} type="button" aria-label={ta.admin.previewOf(quiz.title)} aria-busy={busy} onClick={onOpen}>
      {quiz.first && ready && (
        <Scaled w={1280} h={720} width={THUMB_W}>
          <div aria-hidden="true" className={s.quizThumbFrame} {...themeAttrs(quiz.theme, quiz.dark)}>
            <TvSlide q={quiz.first} index={0} total={quiz.questionCount} issues={[]} patch={noop} readOnly />
          </div>
        </Scaled>
      )}
    </button>
  );
}

/** "…": the row's less used actions. Closes on a choice, a click outside or Escape. */
function MoreMenu({ id, label, children }: { id: string; label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div className={s.more} ref={box}>
      <button ref={toggle} className="btn btn-ghost btn-sm btn-icon" type="button" data-delete={id} aria-label={label} title={ta.admin.more} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
      </button>
      {open && <div className={s.menu} role="menu" aria-label={label}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

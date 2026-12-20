import { useEffect, useMemo, useReducer, useState } from 'react';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { LIMITS, validateQuiz } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { cards } from '../i18n/editorCards.ts';
import { api } from '../net/api.ts';
import type { AdminPage } from '../router.ts';
import { ModeToggle } from '../ui/ModeToggle.tsx';
import { useThemeStyles } from '../ui/useTheme.ts';
import { themeAttrs } from '../ui/themeLook.ts';
import { DEFAULT_THEME } from '../../../shared/themes.ts';
import { describeIssue, editorHistoryReducer, fieldError, issueId, forServer, isBlankSlide, issuesBySlide, newQuestion, playState, visibleIssues, type Draft, type EditorAction } from './editor.ts';
import { initHistory } from './history.ts';
import { MediaField, MediaPicker, withPicked } from './MediaPicker.tsx';
import { IMAGE_RADIUS } from '../../../shared/pin.ts';
import { SettingsPanel } from './SettingsPanel.tsx';
import { EditorNav } from './EditorNav.tsx';
import { SideRail } from './SideRail.tsx';
import { ThemePanel } from './ThemePanel.tsx';
import { SidePanel } from './SidePanel.tsx';
import { CARDS, SIDE_KEY, cardOf, clampWidth, overlays, readSide, type Side, type Tool } from './sidePanel.ts';
import side from './side.module.css';
import { FoldButton, SlideList } from './SlideList.tsx';
import { PANELS_KEY, readPanels, type Panels } from './canvas/model.ts';
import { PhoneSlide } from './canvas/PhoneSlide.tsx';
import { Scaled } from './canvas/Scaled.tsx';
import { Preview } from './Preview.tsx';
import { TvSlide } from './canvas/TvSlide.tsx';
import type { LocalDraft } from './autosave.ts';
import { useAutosave } from './useAutosave.ts';
import s from './editor.module.css';
import { LaunchDialog } from '../ui/LaunchDialog.tsx';
import { startGame } from '../ui/openGame.ts';
import { listShuffle } from './canvas/model.ts';

const blank = (): Draft => ({ title: '', theme: DEFAULT_THEME, dark: false, questions: [newQuestion('quiz')] });
// The preview is laid out at these sizes, the same as a 1280×720 TV and a common phone.
const TV = { w: 1280, h: 720 };
const PHONE = { w: 390, h: 780 };

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready' };

export function Editor({ id, go }: { id: string | null; go: (page: AdminPage, replace?: boolean) => void }) {
  const [history, send] = useReducer(editorHistoryReducer, null, () => initHistory({ draft: blank(), selected: 0 }));
  const state = history.present;
  const dispatch = (action: EditorAction) => send({ type: 'do', action, at: Date.now() });
  const [launching, setLaunching] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [load, setLoad] = useState<Load>(id ? { kind: 'loading' } : { kind: 'ready' });
  // The draft as it came from the server (or the blank new quiz): autosave skips it, restore compares to it.
  const [loaded, setLoaded] = useState<Draft | null>(() => (id ? null : state.draft));
  const [restore, setRestore] = useState<LocalDraft | null>(null);
  const [view, setView] = useState<'tv' | 'phone'>('tv');
  const [picking, setPicking] = useState(false);
  const [pickingBoard, setPickingBoard] = useState(false);
  const [panels, setPanels] = useState<Panels>(() => readPanels(localStorage.getItem(PANELS_KEY)));
  const fold = (key: keyof Panels) => {
    const next = { ...panels, [key]: !panels[key] };
    localStorage.setItem(PANELS_KEY, JSON.stringify(next));
    setPanels(next);
  };
  const [sidePref, setSidePref] = useState<Side>(() => readSide(localStorage.getItem(SIDE_KEY)));
  const [screen, setScreen] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setScreen(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const updateSide = (next: Side) => {
    localStorage.setItem(SIDE_KEY, JSON.stringify(next));
    setSidePref(next);
  };
  // a width saved on a big screen is brought back in range on a small one
  const panelWidth = clampWidth(sidePref.width, screen);
  const openTool = (tool: Tool) => updateSide({ ...sidePref, tool });
  const toggleTool = (tool: Tool) => updateSide({ ...sidePref, tool: sidePref.tool === tool ? null : tool });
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
      send({ type: 'reset', draft });
      save.setVersion(r.version ?? null);
      setLoaded(draft);
      setLoad({ kind: 'ready' });
    });
  }, [id]);

  const { draft, selected } = state;
  const themeReady = useThemeStyles(draft.theme);
  // Blank slides are not saved (see forServer), so their missing texts are not problems either.
  const saving = useMemo(() => forServer(draft), [draft]);
  const savable = useMemo(() => validateQuiz(saving).ok, [saving]);
  const issues = useMemo(() => {
    const r = validateQuiz(draft);
    if (r.ok) return [];
    const blank = saving === draft ? null : new Set(draft.questions.flatMap((q, i) => (isBlankSlide(q) ? [i] : [])));
    if (!blank) return r.issues;
    return r.issues.filter((i) => {
      const { slide } = describeIssue(i, draft.questions);
      return slide === null || !blank.has(slide);
    });
  }, [draft, saving]);
  const grouped = useMemo(() => issuesBySlide(issues), [issues]);
  const shown = useMemo(() => visibleIssues(issues, touched), [issues, touched]);
  const titleError = shown.find((i) => i.path === 'title')?.message;
  const save = useAutosave(id, draft, savable, loaded);
  // A brand-new, untouched quiz is not "4 problems": it is just empty.
  const pristine = !id && draft === loaded;

  useKeys({ undo: () => send({ type: 'undo' }), redo: () => send({ type: 'redo' }) });

  // Takes the author to a problem: its slide, its field (unfolding a panel if needed), and its message.
  const goTo = (issue: ValidationIssue) => {
    const { slide } = describeIssue(issue, draft.questions);
    if (slide !== null) dispatch({ type: 'select', index: slide });
    setTouched(new Set(touched).add(issue.path));
    const find = () => document.querySelector<HTMLElement>(`[name="${issue.path}"], [name^="${issue.path}."]`);
    requestAnimationFrame(() => {
      const el = find();
      if (el) return el.focus();
      if (sidePref.tool !== 'props') openTool('props');
      requestAnimationFrame(() => find()?.focus());
    });
  };

  // Unsaved work from a previous visit (closed tab, server down) is offered back, never applied silently.
  useEffect(() => {
    if (!loaded) return;
    const local = save.localDraft();
    if (local && JSON.stringify(local.draft) !== JSON.stringify(loaded)) setRestore(local);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the quiz is loaded
  }, [loaded]);
  const q = draft.questions[selected];
  const patch = (changes: Record<string, unknown>) => dispatch({ type: 'patch', index: selected, changes });

  const back = <EditorNav go={(page) => go(page)} />;

  if (load.kind !== 'ready') {
    return (
      <main className={s.state}>
        {back}
        {load.kind === 'loading' ? <p className={s.help}>{t.loading}</p> : <p className={s.alert} role="alert">{ta.editor.loadFailed}</p>}
      </main>
    );
  }

  const play = playState(save.savedId, save.status, savable);
  const slideIssues = shown.filter((i) => describeIssue(i, draft.questions).slide === selected && TEXT_FIELD.test(i.path));
  const panelOpen = sidePref.tool !== null && (sidePref.tool !== 'props' || !!q);
  const inFlow = panelOpen && !overlays(screen);
  const columns = `${panels.slides ? '15rem' : '3.5rem'} minmax(0, 1fr) ${inFlow ? `${panelWidth}px` : '0px'} 4.5rem`;

  return (
    <div className={s.editor} onBlurCapture={touch} onChangeCapture={touch}>
      <div className={s.head}>
        <header className={s.top}>
          {back}
          <input
            className={s.titleInput}
            name="title"
            aria-label={ta.editor.quizTitle}
            placeholder={ta.editor.quizTitlePlaceholder}
            value={draft.title}
            maxLength={LIMITS.title}
            aria-invalid={!!titleError}
            title={titleError}
            onChange={(e) => dispatch({ type: 'title', value: e.target.value })}
          />
          {/* near the limit the field stops taking letters: say why */}
          {draft.title.length >= LIMITS.title - 10 && (
            <span className={`${s.titleCount} num`} aria-live="polite" data-full={draft.title.length >= LIMITS.title}>{ta.editor.titleCount(draft.title.length, LIMITS.title)}</span>
          )}
          <p className={s.saveStatus} data-status={save.status} role="status">
            {ta.editor.status[save.status]}
            {(save.status === 'error' || save.status === 'offline') && (
              <button className="btn btn-secondary btn-sm" type="button" onClick={save.retry}>{ta.editor.retry}</button>
            )}
          </p>
          <div className={s.topTools}>
            <div className={s.history} role="group" aria-label={ta.editor.history}>
              <button className="btn btn-ghost btn-sm btn-icon" type="button" disabled={history.past.length === 0} aria-label={ta.editor.undo} title={ta.editor.undo} onClick={() => send({ type: 'undo' })}>
                <ArrowIcon />
              </button>
              <button className="btn btn-ghost btn-sm btn-icon" type="button" disabled={history.future.length === 0} aria-label={ta.editor.redo} title={ta.editor.redo} onClick={() => send({ type: 'redo' })}>
                <ArrowIcon flip />
              </button>
            </div>
            <div className={s.seg} role="group" aria-label={ta.editor.viewAs}>
              <button type="button" aria-pressed={view === 'tv'} onClick={() => setView('tv')}>{ta.editor.tv}</button>
              <button type="button" aria-pressed={view === 'phone'} onClick={() => setView('phone')}>{ta.editor.phone}</button>
            </div>
            <ModeToggle />
            <button className="btn btn-secondary btn-sm" type="button" title={ta.editor.previewAllHelp} disabled={draft.questions.length === 0} onClick={() => setPreviewing(true)}>{ta.editor.previewAll}</button>
            {play === 'wait' ? (
              <button className="btn btn-primary btn-sm" type="button" disabled title={ta.editor.playWait}>{ta.admin.play}</button>
            ) : (
              // an incomplete quiz: « Jouer » shows what is missing instead of doing nothing
              <button className="btn btn-primary btn-sm" type="button" onClick={() => (play === 'play' ? setLaunching(true) : openTool('issues'))}>{ta.admin.play}</button>
            )}
          </div>
        </header>
        {save.conflict && (
          <div className={s.restore} role="alert">
            <span>{ta.editor.conflict}</span>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => { const theirs = save.conflict!.draft; save.takeTheirs(); send({ type: 'reset', draft: theirs }); setLoaded(theirs); }}>{ta.editor.takeTheirs}</button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={save.keepMine}>{ta.editor.keepMine}</button>
          </div>
        )}
        {restore && (
          <div className={s.restore} role="alert">
            <span>{ta.editor.restoreAsk(new Date(restore.savedAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }))}</span>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => { dispatch({ type: 'load', draft: restore.draft }); setRestore(null); }}>{ta.editor.restore}</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => { save.dropLocal(); setRestore(null); }}>{ta.editor.discard}</button>
          </div>
        )}
      </div>
      <div className={`${s.body} ${side.body}`} style={{ gridTemplateColumns: columns }}>
        {panels.slides ? (
          <SlideList
            questions={draft.questions}
            theme={draft.theme}
            dark={draft.dark}
            selected={selected}
            issues={pristine ? new Map() : grouped.slides}
            onSelect={(index) => dispatch({ type: 'select', index })}
            onMove={(from, to) => dispatch({ type: 'move', from, to })}
            onAdd={(card) => dispatch({ type: 'add', kind: CARDS[card].type, preset: CARDS[card].preset })}
            onDuplicate={(index) => dispatch({ type: 'duplicate', index })}
            onDelete={(index) => dispatch({ type: 'remove', index })}
            onFold={() => fold('slides')}
          />
        ) : (
          <div className={s.rail}>
            <FoldButton side="left" open={false} label={ta.editor.unfoldSlides} onClick={() => fold('slides')} />
            <span className={`${s.railText} num`}>{selected + 1} / {draft.questions.length}</span>
          </div>
        )}
        <main className={s.stage}>
          {q && themeReady && (
            <div className={s.stageSlide} {...themeAttrs(draft.theme, draft.dark)}>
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
          {slideIssues.length > 0 ? (
            <ul className={s.slideIssues}>
              {slideIssues.map((issue) => (
                <li key={issue.path} id={issueId(issue.path)}>
                  <button type="button" onClick={() => goTo(issue)}>{describeIssue(issue, draft.questions).field} : {issue.message}</button>
                </li>
              ))}
            </ul>
          ) : (
            <div className={s.stageFoot}>
              <p className={s.stageHint}>{q && isBlankSlide(q) && saving !== draft ? ta.editor.blankSlide : view === 'tv' ? (q && cards.tvHint[cardOf(q)]) ?? ta.editor.tvHint[q?.type ?? 'quiz'] : ta.editor.phoneHint}</p>
              {/* outside the slide on purpose: inside, it would take room the TV gives to the question */}
              {q && (q.type === 'quiz' || q.type === 'poll') && q.options.length > 1 && (
                <button
                  className={`btn btn-secondary btn-sm ${s.shuffleBtn}`}
                  type="button"
                  title={ta.editor.shuffleNowHelp}
                  onClick={() => {
                    const r = listShuffle(q.options, q.type === 'quiz' ? q.correct : [], Math.random);
                    patch(q.type === 'quiz' ? { options: r.values, correct: r.correct } : { options: r.values });
                  }}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
                  </svg>
                  {ta.editor.shuffleNow}
                </button>
              )}
            </div>
          )}
        </main>
        {panelOpen && sidePref.tool && (
          <SidePanel
            title={ta.editor.panelTitles[sidePref.tool]}
            width={panelWidth}
            overlay={!inFlow}
            onWidth={(w) => updateSide({ ...sidePref, width: clampWidth(w, screen) })}
            onClose={() => updateSide({ ...sidePref, tool: null })}
          >
            {sidePref.tool === 'props' && q && (
              <SettingsPanel
                q={q}
                index={selected}
                issues={shown}
                patch={patch}
                setType={(card) => dispatch({ type: 'type', index: selected, kind: CARDS[card].type, preset: CARDS[card].preset })}
                onBoardImage={() => setPickingBoard(true)}
                image={<MediaField media={q.media} name={`questions.${selected}.media`} startError={fieldError(shown, selected, 'media.start')} onChange={(media) => patch({ media })} />}
              />
            )}
            {sidePref.tool === 'themes' && q && (
              <ThemePanel q={q} index={selected} total={draft.questions.length} theme={draft.theme} dark={draft.dark} width={panelWidth} onTheme={(value) => dispatch({ type: 'theme', value })} onDark={(value) => dispatch({ type: 'dark', value })} />
            )}
            {sidePref.tool === 'issues' &&
              (issues.length === 0 ? (
                <p className={side.empty}>{ta.editor.noIssues}</p>
              ) : (
                <>
                <p className={side.empty}>{ta.editor.fixToPlay}</p>
                <ul className={side.issueList}>
                  {issues.map((issue) => {
                    const where = describeIssue(issue, draft.questions);
                    return (
                      <li key={issue.path}>
                        <button type="button" onClick={() => goTo(issue)}>
                          <span className={side.issueWhere}>{where.slide === null ? ta.editor.wholeQuiz : ta.editor.slideN(where.slide + 1)} · {where.field}</span>
                          <span>{issue.message}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                </>
              ))}
            {sidePref.tool === 'help' && (
              <ul className={side.shortcuts}>
                {ta.editor.shortcuts.map(([keys, what]) => (
                  <li key={keys}>
                    <kbd>{keys}</kbd>
                    <span>{what}</span>
                  </li>
                ))}
              </ul>
            )}
          </SidePanel>
        )}
        <SideRail tool={sidePref.tool} issues={pristine ? 0 : issues.length} onTool={toggleTool} />
      </div>
      {previewing && (
        <Preview
          quiz={draft}
          start={selected}
          onClose={(slide) => {
            setPreviewing(false);
            dispatch({ type: 'select', index: slide });
          }}
        />
      )}
      {launching && save.savedId && (
        <LaunchDialog quizTitle={draft.title} offerScreens onLaunch={async (o, join, screen) => { const error = await startGame(save.savedId!, o, join, screen); if (!error) setLaunching(false); return error; }} onClose={() => setLaunching(false)} />
      )}
      {pickingBoard && (
        <MediaPicker
          onClose={() => setPickingBoard(false)}
          onPick={(p) => {
            setPickingBoard(false);
            if (p.type !== 'image') return;
            // the board keeps the photo's shape: measure it before using it
            const img = new Image();
            img.onload = () => img.naturalHeight > 0 && patch({ board: { kind: 'image', url: p.url, ratio: Math.round((img.naturalWidth / img.naturalHeight) * 1000) / 1000 }, target: { x: 0.5, y: 0.5 }, radius: IMAGE_RADIUS });
            img.src = p.url;
          }}
        />
      )}
      {picking && (
        <MediaPicker
          onClose={() => setPicking(false)}
          onPick={(p) => {
            patch({ media: withPicked(q?.media ?? null, p) });
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}

/** Text fields typed on the slide: their messages show under the slide (the rest has its own place). */
const TEXT_FIELD = /\.(question|title|body|unit|(options|accepted|items)\.\d+)$/;

/** Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) undo and redo the editor, also inside text fields. */
function useKeys({ undo, redo }: { undo: () => void; redo: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector('dialog[open]')) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) undo();
      else if ((key === 'z' && e.shiftKey) || key === 'y') redo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}

function ArrowIcon({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
}

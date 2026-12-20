import type { Media, Question, QuestionType, Quiz } from '../../../shared/quiz.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { ta } from '../i18n/frAdmin.ts';
import { MAPS } from '../../../shared/pin.ts';
import { initHistory, record, redo, undo, type History } from './history.ts';

export type Draft = Omit<Quiz, 'id'>;
export type EditorState = { draft: Draft; selected: number };

type Common = { question: string; media: Media; timeLimit: number; readTime: number; points: 0 | 1 | 2 };
const COMMON: Common = { question: '', media: null, timeLimit: 20, readTime: 3, points: 1 };

/** A fresh slide: everything has a sensible default except the texts only the author can write. */
export function newQuestion(type: QuestionType, from: Common = COMMON): Question {
  switch (type) {
    case 'quiz':
      return { type, ...from, options: ['', ''], correct: [0], shuffleAnswers: false };
    case 'true_false':
      return { type, ...from, correct: 0 };
    case 'poll':
      return { type, ...from, options: ['', ''], allowMultiple: false };
    case 'slider':
      return { type, ...from, min: 0, max: 100, step: 1, correct: 50, margin: 5, unit: '', strict: false };
    case 'open':
      return { type, ...from, accepted: [''] };
    case 'order':
      return { type, ...from, items: ['', '', ''], partial: false };
    case 'word_cloud':
      return { type, ...from, points: 0, maxWords: 3 };
    case 'pin':
      return { type, ...from, board: { kind: 'map', map: 'france' }, target: { x: 0.5, y: 0.5 }, radius: MAPS.france.radius, label: '' };
    case 'brainstorm':
      return { type, ...from, points: 0, timeLimit: Math.max(from.timeLimit, 60), maxIdeas: 3, votes: 3, voteTime: 30 };
    case 'scale':
      return { type, ...from, points: 0, scale: '1-5', low: ta.editor.scaleLowDefault, high: ta.editor.scaleHighDefault };
    case 'content':
      return { type, title: from.question, body: '', media: from.media };
  }
}

/** Keeps what both types share (text, image, timing, answer texts between quiz and poll); the rest restarts from defaults. */
export function changeType(q: Question, type: QuestionType): Question {
  if (q.type === type) return q;
  const common: Common =
    q.type === 'content'
      ? { ...COMMON, question: q.title, media: q.media }
      : { question: q.question, media: q.media, timeLimit: q.timeLimit, readTime: q.readTime, points: q.points };
  const next = newQuestion(type, common);
  const options = q.type === 'quiz' || q.type === 'poll' ? q.options.slice(0, 6) : null;
  if (options && (next.type === 'quiz' || next.type === 'poll')) next.options = options;
  return next;
}

export type EditorAction =
  | { type: 'load'; draft: Draft; selected?: number }
  | { type: 'title'; value: string }
  | { type: 'theme'; value: Draft['theme'] }
  | { type: 'dark'; value: boolean }
  | { type: 'select'; index: number }
  /** `preset` = settings of a card of the type grid, applied over the defaults */
  | { type: 'add'; kind: QuestionType; preset?: Record<string, unknown> | undefined }
  | { type: 'remove'; index: number }
  | { type: 'duplicate'; index: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'patch'; index: number; changes: Partial<Record<string, unknown>> }
  | { type: 'type'; index: number; kind: QuestionType; preset?: Record<string, unknown> | undefined };

const clamp = (i: number, length: number) => (length === 0 ? 0 : Math.min(Math.max(i, 0), length - 1));

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const { draft } = state;
  const withQuestions = (questions: Question[], selected = state.selected): EditorState => ({
    draft: { ...draft, questions },
    selected: clamp(selected, questions.length),
  });
  switch (action.type) {
    case 'load':
      return { draft: action.draft, selected: clamp(action.selected ?? 0, action.draft.questions.length) };
    case 'title':
      return { ...state, draft: { ...draft, title: action.value } };
    case 'theme':
      return { ...state, draft: { ...draft, theme: action.value } };
    case 'dark':
      return { ...state, draft: { ...draft, dark: action.value } };
    case 'select':
      return { ...state, selected: clamp(action.index, draft.questions.length) };
    case 'add': {
      const questions = [...draft.questions, { ...newQuestion(action.kind), ...action.preset } as Question];
      return withQuestions(questions, questions.length - 1);
    }
    case 'remove': {
      const questions = draft.questions.filter((_, i) => i !== action.index);
      return withQuestions(questions, action.index < state.selected ? state.selected - 1 : state.selected);
    }
    case 'duplicate': {
      const source = draft.questions[action.index];
      if (!source) return state;
      const questions = [...draft.questions];
      questions.splice(action.index + 1, 0, structuredClone(source));
      return withQuestions(questions, action.index + 1);
    }
    case 'move': {
      const { from, to } = action;
      if (from === to || to < 0 || to >= draft.questions.length || !draft.questions[from]) return state;
      const questions = [...draft.questions];
      const [moved] = questions.splice(from, 1);
      questions.splice(to, 0, moved!);
      let selected = state.selected;
      if (selected === from) selected = to;
      else if (from < selected && to >= selected) selected -= 1;
      else if (from > selected && to <= selected) selected += 1;
      return withQuestions(questions, selected);
    }
    case 'patch':
      return withQuestions(draft.questions.map((q, i) => (i === action.index ? ({ ...q, ...action.changes } as Question) : q)));
    case 'type':
      return withQuestions(draft.questions.map((q, i) => (i === action.index ? ({ ...changeType(q, action.kind), ...action.preset } as Question) : q)));
  }
}

const SLIDE = /^questions\.(\d+)(?:\.(.+))?$/;

/** Splits validator issues into quiz-level ones and per-slide ones, for red thumbnails and field errors. */
export function issuesBySlide(issues: ValidationIssue[]): { quiz: ValidationIssue[]; slides: Map<number, ValidationIssue[]> } {
  const quiz: ValidationIssue[] = [];
  const slides = new Map<number, ValidationIssue[]>();
  for (const issue of issues) {
    const m = SLIDE.exec(issue.path);
    if (!m) {
      quiz.push(issue);
      continue;
    }
    const i = Number(m[1]);
    slides.set(i, [...(slides.get(i) ?? []), issue]);
  }
  return { quiz, slides };
}

export function fieldError(issues: ValidationIssue[], index: number, field: string): string | undefined {
  return issues.find((i) => i.path === `questions.${index}.${field}`)?.message;
}

/** Errors of untouched fields stay hidden; touching an option also reveals its list's own error. */
export function visibleIssues(issues: ValidationIssue[], touched: ReadonlySet<string>): ValidationIssue[] {
  const parts = [...touched];
  return issues.filter((i) => touched.has(i.path) || parts.some((p) => p.startsWith(`${i.path}.`)));
}

/** Typing merges into one undo step per field; clicks are steps of their own; moving around is not a step. */
export function undoKey(action: EditorAction): string | null {
  switch (action.type) {
    case 'select':
      return null;
    case 'title':
      return 'title';
    case 'patch': {
      const keys = Object.keys(action.changes).sort();
      const typed = keys.every((k) => k !== 'correct' && k !== 'media');
      return typed ? `patch:${action.index}:${keys.join(',')}` : '';
    }
    default:
      return '';
  }
}

const authorTexts = (q: Question): string[] => {
  switch (q.type) {
    case 'content':
      return [q.title, q.body];
    case 'quiz':
    case 'poll':
      return [q.question, ...q.options];
    case 'open':
      return [q.question, ...q.accepted];
    case 'order':
      return [q.question, ...q.items];
    default:
      return [q.question];
  }
};

/** A slide the author added but has not written anything on yet. */
export const isBlankSlide = (q: Question): boolean => q.media === null && authorTexts(q).every((x) => x.trim() === '');

/** What goes to the server: blank slides would only make the whole quiz invalid, so they stay in the editor. */
export function forServer(draft: Draft): Draft {
  const questions = draft.questions.filter((q) => !isBlankSlide(q));
  return questions.length === 0 || questions.length === draft.questions.length ? draft : { ...draft, questions };
}

const FIELD = /^(\w+)(?:\.(\d+))?/;

/** Where a validator problem is, in the words the editor shows: the slide (null = the whole quiz) and the field. */
export function describeIssue(issue: ValidationIssue, questions: Question[]): { slide: number | null; field: string } {
  const m = SLIDE.exec(issue.path);
  if (!m) return { slide: null, field: issue.path === 'title' ? ta.editor.quizTitle : ta.editor.slides };
  const slide = Number(m[1]);
  const q = questions[slide];
  const f = FIELD.exec(m[2] ?? '');
  const key = f?.[1] ?? '';
  const n = f?.[2] === undefined ? null : Number(f[2]) + 1;
  const e = ta.editor;
  const labels: Record<string, string> = {
    question: q?.type === 'true_false' ? e.statement : e.question,
    title: e.slideTitle,
    body: e.body,
    options: n ? e.option(n) : e.options,
    accepted: n ? e.acceptedOne(n) : e.accepted,
    items: n ? e.item(n) : e.items,
    correct: q?.type === 'slider' ? e.target : e.correct,
    min: e.min,
    max: e.max,
    step: e.step,
    margin: e.margin,
    unit: e.unit,
    timeLimit: e.timeLimit,
    readTime: e.readTime,
    points: e.points,
    media: e.image,
  };
  return { slide, field: labels[key] ?? e.slideN(slide + 1) };
}

export type HistoryAction =
  | { type: 'do'; action: EditorAction; at: number }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset'; draft: Draft; selected?: number };

/** The editor state with undo: a load from the server starts a fresh history. */
export function editorHistoryReducer(h: History<EditorState>, a: HistoryAction): History<EditorState> {
  switch (a.type) {
    case 'do':
      return record(h, editorReducer(h.present, a.action), undoKey(a.action), a.at);
    case 'undo':
      return undo(h);
    case 'redo':
      return redo(h);
    case 'reset':
      return initHistory({ draft: a.draft, selected: clamp(a.selected ?? 0, a.draft.questions.length) });
  }
}

/** Id of the visible message of a field, for aria-describedby. */
export const issueId = (path: string) => `issue-${path.replace(/\./g, '-')}`;

export type PlayState = 'play' | 'fix' | 'wait';
/** What « Jouer » does: open the problems while the quiz cannot be saved, wait for a pending save, else launch. */
export function playState(savedId: string | null, status: string, savable: boolean): PlayState {
  if (!savable) return 'fix';
  if (savedId === null || status === 'pending' || status === 'saving') return 'wait';
  return 'play';
}

import type { Media, Question, QuestionType, Quiz } from '../../../shared/quiz.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';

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
      return { type, ...from, min: 0, max: 100, step: 1, correct: 50, margin: 5, unit: '' };
    case 'open':
      return { type, ...from, accepted: [''] };
    case 'order':
      return { type, ...from, items: ['', '', ''] };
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
  | { type: 'shuffle'; value: boolean }
  | { type: 'select'; index: number }
  | { type: 'add'; kind: QuestionType }
  | { type: 'remove'; index: number }
  | { type: 'duplicate'; index: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'patch'; index: number; changes: Partial<Record<string, unknown>> }
  | { type: 'type'; index: number; kind: QuestionType };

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
    case 'shuffle':
      return { ...state, draft: { ...draft, shuffleQuestions: action.value } };
    case 'select':
      return { ...state, selected: clamp(action.index, draft.questions.length) };
    case 'add': {
      const questions = [...draft.questions, newQuestion(action.kind)];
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
      return withQuestions(draft.questions.map((q, i) => (i === action.index ? changeType(q, action.kind) : q)));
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

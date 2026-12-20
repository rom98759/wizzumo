import type { HostView, PollReveal, PublicQuestion, Reveal } from '../../../shared/protocol.ts';
import type { Question, Quiz } from '../../../shared/quiz.ts';
import { LIMITS } from '../../../shared/validation.ts';
import { ta } from '../i18n/frAdmin.ts';

/** Made-up votes so the author sees the scale's bars before anyone plays. */
export function scaleSample(scale: '1-5' | '0-10'): number[] {
  return scale === '1-5' ? [1, 2, 5, 9, 7] : [0, 0, 1, 0, 1, 1, 2, 3, 4, 5, 7];
}

/** One screen of the preview: the TV view it draws, and which slide of the quiz it belongs to. */
export type PreviewStep = { slide: number; view: HostView };
type Scored = Exclude<Question, { type: 'content' }>;

/** The question as the TV shows it; the preview keeps the quiz's own answer order. */
function shown(q: Scored): PublicQuestion {
  const base = { question: q.question, media: q.media };
  switch (q.type) {
    case 'quiz':
      return { type: 'quiz', ...base, options: q.options.slice(), multi: q.correct.length > 1 };
    case 'true_false':
      return { type: 'true_false', ...base };
    case 'poll':
      return { type: 'poll', ...base, options: q.options.slice(), multi: q.allowMultiple };
    case 'slider':
      return { type: 'slider', ...base, min: q.min, max: q.max, step: q.step, unit: q.unit };
    case 'open':
      return { type: 'open', ...base, maxLength: LIMITS.openAnswer };
    case 'order':
      return { type: 'order', ...base, items: q.items.slice() };
    case 'word_cloud':
      return { type: 'word_cloud', ...base, maxWords: q.maxWords, maxLength: LIMITS.cloudWord };
    case 'scale':
      return { type: 'scale', ...base, scale: q.scale, low: q.low, high: q.high };
    case 'pin':
      return { type: 'pin', ...base, board: q.board, opinion: q.opinion === true };
    case 'brainstorm':
      // made-up ideas so the author sees the wall before anyone plays
      return { type: 'brainstorm', ...base, stage: 'ideas', maxIdeas: q.maxIdeas, maxLength: LIMITS.idea, votes: q.votes, ideas: ta.editor.ideaSample.map(([text], id) => ({ id, text })) };
  }
}

/** The correction with nobody having answered yet. */
function correction(q: Scored): Reveal | PollReveal {
  const empty = (n: number) => ({ counts: Array<number>(n).fill(0), pickedBy: Array.from({ length: n }, () => [] as string[]) });
  switch (q.type) {
    case 'quiz':
      return { kind: 'choice', correct: q.correct.slice().sort((a, b) => a - b), ...empty(q.options.length) };
    case 'true_false':
      return { kind: 'choice', correct: [q.correct], ...empty(2) };
    case 'poll':
      return { kind: 'poll', ...empty(q.options.length) };
    case 'slider':
      return { kind: 'slider', correct: q.correct, margin: q.margin, values: [] };
    case 'open':
      return { kind: 'open', accepted: q.accepted.slice(), answers: [] };
    case 'order':
      return { kind: 'order', correctOrder: q.items.map((_, i) => i), perfectCount: 0 };
    case 'word_cloud':
      // a sample so the author sees what the cloud looks like before anyone plays
      return { kind: 'cloud', words: ta.editor.cloudSample.map(([text, count]) => ({ text, count })) };
    case 'scale':
      return { kind: 'scale', counts: scaleSample(q.scale) };
    case 'brainstorm':
      return { kind: 'brainstorm', ideas: ta.editor.ideaSample.map(([text, votes], id) => ({ id, text, votes, authors: [] })) };
    case 'pin':
      return { kind: 'pin', target: q.opinion ? null : q.target, radius: q.radius, unit: q.board.kind === 'map' ? 'km' : '%', label: q.label, pins: [] };
  }
}

/** Every screen of the quiz in game order, built from the quiz alone: no game, no players. */
export function previewSteps(quiz: Pick<Quiz, 'title' | 'theme' | 'dark' | 'questions'>): PreviewStep[] {
  const total = quiz.questions.length;
  const common = {
    code: '',
    quizTitle: quiz.title,
    theme: quiz.theme,
    dark: quiz.dark,
    mode: 'solo' as const,
    shuffleQuestions: false,
    muted: false,
    reactions: false,
    music: { on: false, track: null },
    showLeaderboard: true,
    autoAdvance: 0,
    autoNext: null,
    authors: false,
    paused: false,
    requests: [],
    players: [],
    teams: [],
    nextQuestion: null,
  };
  return quiz.questions.flatMap((q, slide): PreviewStep[] => {
    const progress = { index: slide, total };
    if (q.type === 'content') return [{ slide, view: { ...common, phase: 'content', progress, slide: q } }];
    const question = shown(q);
    return [
      { slide, view: { ...common, phase: 'answering', progress, question, remainingMs: q.timeLimit * 1000, totalMs: q.timeLimit * 1000, answered: 0, total: 0 } },
      { slide, view: { ...common, phase: 'reveal', progress, question, reveal: correction(q), facts: [] } },
    ];
  });
}

/** First step of a slide, or the start when it is out of range. */
export const stepAt = (steps: PreviewStep[], slide: number) => Math.max(0, steps.findIndex((s) => s.slide === slide));

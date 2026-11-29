import type { Question, Quiz } from '../../shared/quiz.ts';
import { validateQuiz } from '../../shared/validation.ts';

/** Builds a quiz through the real validator so tests always use valid, defaulted data. */
export function makeQuiz(questions: Record<string, unknown>[], extra: Record<string, unknown> = {}): Quiz {
  const r = validateQuiz({ title: 'Test', questions, ...extra });
  if (!r.ok) throw new Error(`invalid test quiz: ${JSON.stringify(r.issues)}`);
  return { id: 'test', ...r.quiz };
}

const fast = { readTime: 0, timeLimit: 10 };

export const Q = {
  quiz: (extra: Record<string, unknown> = {}) => ({ type: 'quiz', question: 'Capitale ?', options: ['Paris', 'Lyon', 'Nice', 'Brest'], correct: [0], ...fast, ...extra }),
  trueFalse: (extra: Record<string, unknown> = {}) => ({ type: 'true_false', question: 'Vrai ?', correct: 0, ...fast, ...extra }),
  poll: (extra: Record<string, unknown> = {}) => ({ type: 'poll', question: 'Dessert ?', options: ['Tarte', 'Glace'], ...fast, ...extra }),
  content: (extra: Record<string, unknown> = {}) => ({ type: 'content', title: 'Pause', body: 'On souffle', ...extra }),
  slider: (extra: Record<string, unknown> = {}) => ({ type: 'slider', question: 'Combien ?', min: 0, max: 100, step: 1, correct: 50, margin: 10, ...fast, ...extra }),
  open: (extra: Record<string, unknown> = {}) => ({ type: 'open', question: 'Animal ?', accepted: ['Chat'], ...fast, ...extra }),
  cloud: (extra: Record<string, unknown> = {}) => ({ type: 'word_cloud', question: 'Un mot pour Céline ?', ...fast, ...extra }),
  scale: (extra: Record<string, unknown> = {}) => ({ type: 'scale', question: 'Tu aimes Céline ?', low: 'Pas du tout', high: 'Fan absolue', ...fast, ...extra }),
  pin: (extra: Record<string, unknown> = {}) => ({ type: 'pin', question: 'Où est Angoulême ?', board: { kind: 'map', map: 'france' }, target: { x: 0.4, y: 0.6 }, label: 'Angoulême', ...fast, ...extra }),
  brainstorm: (extra: Record<string, unknown> = {}) => ({ type: 'brainstorm', question: 'Quel cadeau ?', maxIdeas: 2, votes: 2, voteTime: 15, ...fast, timeLimit: 20, ...extra }),
  order: (extra: Record<string, unknown> = {}) => ({ type: 'order', question: 'Trier', items: ['un', 'deux', 'trois'], ...fast, ...extra }),
};

export function allTypesQuiz(): Quiz {
  return makeQuiz([Q.quiz(), Q.trueFalse(), Q.poll(), Q.content(), Q.slider(), Q.open(), Q.order()]);
}

export type { Question };

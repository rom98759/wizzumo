export function emptyQuestion(type = 'quiz') {
  const base = { type, question: '', media: null, timeLimit: 20, readTime: 3, points: 1, shuffleAnswers: false };
  if (type === 'true_false') return { ...base, options: ['Vrai', 'Faux'], correctAnswers: [0], allowMultiple: false };
  if (type === 'poll') return { ...base, options: ['Option A', 'Option B'], correctAnswers: [], allowMultiple: false };
  if (type === 'content') return { ...base, body: '', options: [], correctAnswers: [] };
  return { ...base, options: ['Réponse A', 'Réponse B'], correctAnswers: [0], allowMultiple: false };
}

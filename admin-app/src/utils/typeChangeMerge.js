// Au changement de type, on garde ce qui est compatible plutôt que de tout réinitialiser
// (contrairement à l'ancien admin.js qui remplaçait la question entière par emptyQuestion(newType)).
export function mergeOnTypeChange(question, newType) {
  const base = { ...question, type: newType };

  if (newType === 'true_false') {
    return { ...base, options: ['Vrai', 'Faux'], correctAnswers: [0], allowMultiple: false };
  }

  if (newType === 'content') {
    return { ...base, body: question.body || '', options: [], correctAnswers: [] };
  }

  // quiz <-> poll : on garde le texte des options, on réinitialise les bonnes réponses
  // (sémantique de scoring différente entre les deux types)
  const options = question.options && question.options.length >= 2
    ? question.options.slice(0, 6)
    : ['Réponse A', 'Réponse B'];

  return {
    ...base,
    options,
    correctAnswers: newType === 'poll' ? [] : [0],
    allowMultiple: newType === 'poll' ? !!question.allowMultiple : false
  };
}

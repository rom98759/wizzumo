export function needsCorrectAnswer(type) {
  return type === 'quiz' || type === 'true_false';
}

export function hasMissingCorrectAnswer(question) {
  return needsCorrectAnswer(question.type) && question.correctAnswers.length === 0;
}

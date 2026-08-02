const PREFIX = 'quizEditor:lastIndex:';

export function getLastSlideIndex(quizId) {
  if (!quizId) return 0;
  const raw = sessionStorage.getItem(PREFIX + quizId);
  const n = raw === null ? 0 : parseInt(raw, 10);
  return Number.isNaN(n) ? 0 : n;
}

export function setLastSlideIndex(quizId, index) {
  if (!quizId) return;
  sessionStorage.setItem(PREFIX + quizId, String(index));
}

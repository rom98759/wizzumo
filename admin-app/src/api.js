async function request(url, options) {
  const res = await fetch(url, options);
  let body = null;
  try {
    body = await res.json();
  } catch {
    // no JSON body
  }
  if (!res.ok) {
    throw new Error((body && body.error) || `Erreur ${res.status}`);
  }
  return body;
}

export function getQuizzes() {
  return request('/api/quizzes');
}

export function getQuiz(id) {
  return request(`/api/quizzes/${id}`);
}

export function createQuiz(quiz) {
  return request('/api/quizzes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(quiz)
  });
}

export function updateQuiz(id, quiz) {
  return request(`/api/quizzes/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(quiz)
  });
}

export function deleteQuiz(id) {
  return request(`/api/quizzes/${id}`, { method: 'DELETE' });
}

export function getHistory() {
  return request('/api/history');
}

export function getMediaLibrary() {
  return request('/api/media');
}

export function uploadMedia(file) {
  const formData = new FormData();
  formData.append('image', file);
  return request('/api/media/upload', { method: 'POST', body: formData });
}

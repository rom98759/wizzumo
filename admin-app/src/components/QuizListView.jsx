import { useEffect, useState } from 'react';
import { getQuizzes } from '../api.js';

export default function QuizListView({ onEdit, onNew }) {
  const [quizzes, setQuizzes] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getQuizzes()
      .then(setQuizzes)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="admin-card">
      <button onClick={onNew}>➕ Nouveau quiz</button>
      {error && <p className="error-msg">{error}</p>}
      {quizzes === null && !error && <p className="muted">Chargement…</p>}
      {quizzes && quizzes.length === 0 && <p className="muted">Aucun quiz pour le moment.</p>}
      {quizzes && quizzes.map((q) => (
        <div className="quiz-list-row" key={q.id}>
          <span>{q.title} <span className="muted">({q.questionCount} questions)</span></span>
          <div>
            <a className="small" href={`/host.html?quiz=${encodeURIComponent(q.id)}&autostart=1`}>▶️ Jouer</a>
            <button className="small secondary" onClick={() => onEdit(q.id)}>Modifier</button>
          </div>
        </div>
      ))}
    </div>
  );
}

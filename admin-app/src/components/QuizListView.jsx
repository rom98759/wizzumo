import { useEffect, useState } from 'react';
import { getQuizzes } from '../api.js';
import QuizCard from './QuizCard.jsx';

export default function QuizListView({ onEdit, onNew }) {
  const [quizzes, setQuizzes] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    getQuizzes()
      .then(setQuizzes)
      .catch((e) => setError(e.message));
  }, []);

  const term = search.trim().toLowerCase();
  const filtered = quizzes ? quizzes.filter((q) => q.title.toLowerCase().includes(term)) : [];

  return (
    <div className="admin-card">
      <div className="quiz-toolbar">
        <input
          type="text"
          placeholder="Rechercher un quiz…"
          aria-label="Rechercher un quiz"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {error && <p className="error-msg">{error}</p>}
      {quizzes === null && !error && <p className="muted">Chargement…</p>}
      {quizzes && quizzes.length === 0 && <p className="muted">Aucun quiz pour le moment.</p>}
      {quizzes && quizzes.length > 0 && filtered.length === 0 && (
        <p className="muted">Aucun quiz ne correspond à la recherche.</p>
      )}
      <div className="quiz-grid">
        <button type="button" className="quiz-card-new" onClick={onNew}>
          <span className="plus">+</span>
          Nouveau quiz
        </button>
        {filtered.map((q) => (
          <QuizCard key={q.id} quiz={q} onEdit={onEdit} />
        ))}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';

// Portage de la sélection de quiz + du lancement rapide depuis l'admin
// (?quiz=<id>&autostart=1), voir host.js:36-58.
export default function SetupScreen({ error, onCreateRoom }) {
  const [quizzes, setQuizzes] = useState(null);
  const [quizId, setQuizId] = useState('');
  const autostartedRef = useRef(false);

  useEffect(() => {
    fetch('/api/quizzes')
      .then((r) => r.json())
      .then((list) => {
        setQuizzes(list);
        if (list.length === 0) return;

        const params = new URLSearchParams(window.location.search);
        const paramQuizId = params.get('quiz');
        if (paramQuizId && list.some((q) => q.id === paramQuizId)) {
          setQuizId(paramQuizId);
          if (params.get('autostart') === '1' && !autostartedRef.current) {
            autostartedRef.current = true;
            onCreateRoom(paramQuizId);
          }
        } else {
          setQuizId(list[0].id);
        }
      });
  }, [onCreateRoom]);

  return (
    <div className="card">
      <h1>🎮 Kahoot Local</h1>
      <p className="muted">Choisis un quiz pour créer une partie</p>
      {quizzes && quizzes.length === 0 ? (
        <select disabled>
          <option>Aucun quiz — crée-en un dans l'admin</option>
        </select>
      ) : (
        <select value={quizId} onChange={(e) => setQuizId(e.target.value)}>
          {(quizzes || []).map((q) => (
            <option key={q.id} value={q.id}>{q.title} ({q.questionCount} questions)</option>
          ))}
        </select>
      )}
      <button
        disabled={!quizzes || quizzes.length === 0}
        onClick={() => onCreateRoom(quizId)}
      >
        Créer la partie
      </button>
      <p className="muted"><a href="/admin/" style={{ color: 'var(--gray)' }}>✏️ Gérer / créer des quiz</a></p>
      <p className="error-msg">{error}</p>
    </div>
  );
}

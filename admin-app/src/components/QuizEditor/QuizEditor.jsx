import { useEffect, useState } from 'react';
import { useQuizEditorState } from '../../hooks/useQuizEditorState.js';
import { getQuiz, createQuiz, updateQuiz, deleteQuiz } from '../../api.js';
import SlideList from './SlideList.jsx';
import SlideCanvas from './SlideCanvas.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import ThemePicker from './ThemePicker.jsx';

export default function QuizEditor({ quizId, onDone }) {
  const [state, dispatch] = useQuizEditorState();
  const [loading, setLoading] = useState(!!quizId);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!quizId) return;
    setLoading(true);
    getQuiz(quizId)
      .then((quiz) => {
        dispatch({ type: 'LOAD_QUIZ', quiz });
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, [quizId, dispatch]);

  const { quiz, selectedIndex } = state;
  const selectedQuestion = quiz.questions[selectedIndex];

  async function handleSave() {
    setError('');
    if (!quiz.title || !quiz.title.trim()) {
      setError('Le quiz doit avoir un titre.');
      return;
    }
    if (quiz.questions.length === 0) {
      setError('Ajoute au moins une question.');
      return;
    }
    try {
      if (quiz.id) {
        await updateQuiz(quiz.id, quiz);
      } else {
        await createQuiz(quiz);
      }
      onDone();
    } catch (e) {
      setError(e.message || "Erreur lors de l'enregistrement.");
    }
  }

  async function handleDelete() {
    if (!quiz.id) return;
    if (!confirm(`Supprimer le quiz "${quiz.title}" ? Cette action est irréversible.`)) return;
    try {
      await deleteQuiz(quiz.id);
      onDone();
    } catch (e) {
      setError(e.message);
    }
  }

  if (loading) {
    return (
      <div className="editor-shell">
        <p className="muted" style={{ padding: 20 }}>Chargement…</p>
      </div>
    );
  }

  return (
    <div className="editor-shell">
      <div className="editor-topbar">
        <button type="button" className="small secondary" onClick={onDone}>← Retour</button>
        <input
          type="text"
          className="editor-title-input"
          value={quiz.title}
          placeholder="Titre du quiz"
          onChange={(e) => dispatch({ type: 'SET_TITLE', value: e.target.value })}
        />
        <label className="settings-checkbox topbar-checkbox">
          <input
            type="checkbox"
            checked={!!quiz.shuffleQuestions}
            onChange={(e) => dispatch({ type: 'SET_SHUFFLE_QUESTIONS', value: e.target.checked })}
          />
          Mélanger les questions
        </label>
        <ThemePicker themeId={quiz.theme} onChange={(id) => dispatch({ type: 'SET_THEME', id })} compact />
        <div className="topbar-actions">
          <button type="button" className="small" onClick={handleSave}>💾 Enregistrer</button>
          {quiz.id && <button type="button" className="small danger" onClick={handleDelete}>🗑️</button>}
        </div>
      </div>

      {error && <p className="error-msg" style={{ padding: '0 16px', margin: '8px 0 0' }}>{error}</p>}

      <div className="editor-body">
        <SlideList questions={quiz.questions} selectedIndex={selectedIndex} dispatch={dispatch} />
        {selectedQuestion && <SlideCanvas question={selectedQuestion} index={selectedIndex} dispatch={dispatch} />}
        {selectedQuestion && <SettingsPanel question={selectedQuestion} index={selectedIndex} dispatch={dispatch} />}
      </div>
    </div>
  );
}

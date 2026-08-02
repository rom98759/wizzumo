import { useEffect, useRef, useState } from 'react';
import { useQuizEditorState } from '../../hooks/useQuizEditorState.js';
import { getQuiz, createQuiz, updateQuiz, deleteQuiz } from '../../api.js';
import { getLastSlideIndex, setLastSlideIndex } from '../../utils/lastSlideIndex.js';
import SlideList from './SlideList.jsx';
import SlideCanvas from './SlideCanvas.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import ThemePicker from './ThemePicker.jsx';
import Toast from '../Toast.jsx';

const AUTOSAVE_DELAY_MS = 1200;
const TOAST_DURATION_MS = 2200;

function isQuizSavable(quiz) {
  return !!(quiz.title && quiz.title.trim()) && quiz.questions.length > 0;
}

export default function QuizEditor({ quizId, onDone }) {
  const [state, dispatch] = useQuizEditorState();
  const [loading, setLoading] = useState(!!quizId);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const { quiz, selectedIndex } = state;
  const selectedQuestion = quiz.questions[selectedIndex];

  // Évite un auto-save au montage / juste après le chargement initial du quiz
  // (rien n'a été modifié à ce moment-là, inutile de le renvoyer au serveur).
  const skipNextAutosaveRef = useRef(true);
  const quizRef = useRef(quiz);
  quizRef.current = quiz;
  const savingRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const isMountedRef = useRef(true);
  const debounceTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!quizId) return;
    setLoading(true);
    getQuiz(quizId)
      .then((loadedQuiz) => {
        skipNextAutosaveRef.current = true;
        dispatch({ type: 'LOAD_QUIZ', quiz: loadedQuiz, selectedIndex: getLastSlideIndex(loadedQuiz.id) });
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, [quizId, dispatch]);

  // Mémorise la slide sélectionnée pour la retrouver à la prochaine ouverture.
  useEffect(() => {
    if (quiz.id) setLastSlideIndex(quiz.id, selectedIndex);
  }, [quiz.id, selectedIndex]);

  function showToast(type, message) {
    if (!isMountedRef.current) return;
    clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setToast(null);
    }, TOAST_DURATION_MS);
  }

  async function persist(quizToSave, { silent } = {}) {
    if (!isQuizSavable(quizToSave)) return;
    if (savingRef.current) {
      pendingSaveRef.current = true;
      return;
    }
    savingRef.current = true;
    try {
      if (quizToSave.id) {
        await updateQuiz(quizToSave.id, quizToSave);
      } else {
        const saved = await createQuiz(quizToSave);
        if (isMountedRef.current) dispatch({ type: 'SET_QUIZ_ID', id: saved.id });
      }
      if (!silent) showToast('ok', 'Enregistré');
    } catch (e) {
      showToast('error', e.message || "Erreur d'enregistrement");
    } finally {
      savingRef.current = false;
      if (pendingSaveRef.current) {
        pendingSaveRef.current = false;
        persist(quizRef.current, { silent: true });
      }
    }
  }

  // Auto-save : débounce sur chaque changement du quiz, hors chargement initial.
  useEffect(() => {
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      persist(quizRef.current, { silent: false });
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(debounceTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiz]);

  useEffect(() => () => {
    clearTimeout(debounceTimerRef.current);
    clearTimeout(toastTimerRef.current);
  }, []);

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
    clearTimeout(debounceTimerRef.current);
    await persist(quiz, { silent: false });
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

      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  );
}

import { useState } from 'react';
import QuizListView from './components/QuizListView.jsx';
import HistoryView from './components/HistoryView.jsx';
import QuizEditor from './components/QuizEditor/QuizEditor.jsx';

export default function App() {
  const [view, setView] = useState({ name: 'list' });

  if (view.name === 'editor') {
    return (
      <QuizEditor
        key={view.quizId ?? 'new'}
        quizId={view.quizId}
        onDone={() => setView({ name: 'list' })}
      />
    );
  }

  return (
    <div className="admin-wrap">
      <div className="admin-header">
        <h1>🛠️ Administration</h1>
        <a href="/host.html">← Retour à l'accueil hôte</a>
      </div>

      <div className="tabs">
        <button
          className={`tab-btn ${view.name !== 'history' ? 'active' : ''}`}
          onClick={() => setView({ name: 'list' })}
        >
          Quiz
        </button>
        <button
          className={`tab-btn ${view.name === 'history' ? 'active' : ''}`}
          onClick={() => setView({ name: 'history' })}
        >
          Historique
        </button>
      </div>

      {view.name === 'list' && (
        <QuizListView
          onNew={() => setView({ name: 'editor', quizId: null })}
          onEdit={(id) => setView({ name: 'editor', quizId: id })}
        />
      )}

      {view.name === 'history' && <HistoryView />}
    </div>
  );
}

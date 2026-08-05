import { THEMES, DEFAULT_THEME_ID } from '@shared/themes.js';

export default function QuizCard({ quiz, onEdit }) {
  const theme = THEMES.find((t) => t.id === quiz.theme) || THEMES.find((t) => t.id === DEFAULT_THEME_ID);

  return (
    <div className="quiz-card">
      <div
        className="quiz-card-poster"
        aria-hidden="true"
        style={{ background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.accent})` }}
      >
        {[...quiz.title.trim()][0].toUpperCase()}
      </div>
      <div className="quiz-card-body">
        <div className="quiz-card-title">{quiz.title}</div>
        <div className="quiz-card-meta">
          <span className="theme-chip">
            <span className="theme-dot" style={{ background: theme.colors.accent }} />
            {theme.label}
          </span>
          <span className="muted">{quiz.questionCount} questions</span>
        </div>
        <div className="quiz-card-actions">
          <a className="small" href={`/host.html?quiz=${encodeURIComponent(quiz.id)}&autostart=1`}>▶️ Jouer</a>
          <button className="small secondary" onClick={() => onEdit(quiz.id)}>Modifier</button>
        </div>
      </div>
    </div>
  );
}

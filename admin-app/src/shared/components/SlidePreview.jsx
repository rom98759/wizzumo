import { THUMB_LOGICAL_WIDTH, THUMB_LOGICAL_HEIGHT, ANSWER_COLORS } from '../utils/slideCanvas.js';

// Rendu purement présentationnel (lecture seule) d'une slide, à taille logique fixe.
// Réutilisé pour les miniatures de l'admin, mise à l'échelle fixe appliquée par le parent.
export default function SlidePreview({ question }) {
  const isContent = question.type === 'content';

  return (
    <div className="slide-preview-frame" style={{ width: THUMB_LOGICAL_WIDTH, height: THUMB_LOGICAL_HEIGHT }}>
      <div className="question-box">{question.question || '(sans titre)'}</div>
      {question.media && question.media.url && (
        <img className="question-media" src={question.media.url} alt="" />
      )}
      {isContent ? (
        <div className="preview-body">{question.body}</div>
      ) : question.options ? (
        <div className={`answers-grid ${question.options.length === 2 ? 'two-col-tf' : ''}`}>
          {question.options.map((opt, i) => (
            <div key={i} className="answer-btn" style={{ background: `var(--${ANSWER_COLORS[i % 6]})` }}>
              {opt}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

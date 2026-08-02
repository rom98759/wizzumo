import { useEffect, useRef } from 'react';
import { fieldVisibility } from '../../utils/fieldVisibility.js';
import { ANSWER_COLORS } from '../../utils/slideCanvas.js';

// Textarea qui grandit avec son contenu au lieu d'afficher une scrollbar interne
// (une scrollbar dans une slide colorée casse l'illusion d'édition directe).
function AutoGrowTextarea({ className, value, ...props }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return <textarea ref={ref} className={className} value={value} {...props} />;
}

// Canvas d'édition central : reproduit fidèlement la mise en page réelle du jeu
// (host.js / style.css) avec les champs texte remplacés par des inputs éditables
// directement en place, plutôt qu'un formulaire séparé.
export default function SlideCanvas({ question, index, dispatch }) {
  const vis = fieldVisibility(question.type);

  function setField(field, value) {
    dispatch({ type: 'SET_QUESTION_FIELD', index, field, value });
  }

  return (
    <div className="editor-center">
      <div className="canvas-toolbar">
        <input
          type="text"
          className="canvas-media-input"
          placeholder="🖼️ URL d'image (optionnel)"
          value={(question.media && question.media.url) || ''}
          onChange={(e) => setField('media', e.target.value ? { type: 'image', url: e.target.value } : null)}
        />
      </div>

      <div className="slide-canvas">
        {question.media && question.media.url && (
          <img className="question-media" src={question.media.url} alt="" />
        )}

        <AutoGrowTextarea
          className="canvas-question-input"
          value={question.question}
          placeholder="Ta question ou le titre de la diapo"
          rows={1}
          onChange={(e) => setField('question', e.target.value)}
        />

        {vis.showBody && (
          <AutoGrowTextarea
            className="canvas-body-input"
            value={question.body || ''}
            placeholder="Texte libre affiché sur la diapo"
            rows={3}
            onChange={(e) => setField('body', e.target.value)}
          />
        )}

        {vis.showOptions && (
          <div className={`answers-grid ${question.options.length === 2 ? 'two-col-tf' : ''}`}>
            {question.options.map((opt, optIndex) => (
              <div
                className="answer-btn canvas-answer-tile"
                key={optIndex}
                style={{ background: `var(--${ANSWER_COLORS[optIndex % 6]})` }}
              >
                {vis.optionsShowCheckbox && (
                  <button
                    type="button"
                    className={`answer-correct-toggle ${question.correctAnswers.includes(optIndex) ? 'active' : ''}`}
                    title="Marquer comme bonne réponse"
                    onClick={() => dispatch({ type: 'TOGGLE_CORRECT', index, optionIndex: optIndex })}
                  >
                    ✓
                  </button>
                )}
                <input
                  type="text"
                  className="canvas-answer-input"
                  value={opt}
                  disabled={!vis.optionsEditable}
                  placeholder="Texte de la réponse"
                  onChange={(e) => dispatch({ type: 'SET_OPTION_TEXT', index, optionIndex: optIndex, value: e.target.value })}
                />
                {vis.optionRemovable(question.options.length) && (
                  <button
                    type="button"
                    className="answer-remove-btn"
                    title="Supprimer cette réponse"
                    onClick={() => dispatch({ type: 'REMOVE_OPTION', index, optionIndex: optIndex })}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            {vis.showAddOption && question.options.length < 6 && (
              <button
                type="button"
                className="answer-btn canvas-add-answer"
                onClick={() => dispatch({ type: 'ADD_OPTION', index })}
              >
                ➕ Ajouter une réponse
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

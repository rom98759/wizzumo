import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import { fieldVisibility } from '../../utils/fieldVisibility.js';
import { ANSWER_COLORS } from '../../shared/utils/slideCanvas.js';
import MediaPickerOverlay from './MediaPickerOverlay.jsx';

// Textarea qui grandit avec son contenu au lieu d'afficher une scrollbar interne
// (une scrollbar dans une slide colorée casse l'illusion d'édition directe).
// useLayoutEffect (plutôt que useEffect) : la mesure/ajustement se fait avant le
// paint, donc SlideCanvas peut ensuite uniformiser les hauteurs (voir plus bas)
// dans le même passage, sans flash visuel intermédiaire.
// forwardRef : permet à SlideCanvas d'accéder au noeud DOM pour synchroniser la
// hauteur des réponses entre elles (voir le useLayoutEffect plus bas).
const AutoGrowTextarea = forwardRef(function AutoGrowTextarea({ className, value, ...props }, forwardedRef) {
  const innerRef = useRef(null);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={(node) => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      }}
      className={className}
      value={value}
      {...props}
    />
  );
});

// Limites alignées sur celles de Kahoot pour éviter qu'un texte trop long
// ne casse la mise en page de la slide (host.js n'a pas de wrapping prévu au-delà).
const QUESTION_MAX_LENGTH = 120;
const BODY_MAX_LENGTH = 500;
const OPTION_MAX_LENGTH = 75;

// Canvas d'édition central : reproduit fidèlement la mise en page réelle du jeu
// (host.js / style.css) avec les champs texte remplacés par des inputs éditables
// directement en place, plutôt qu'un formulaire séparé.
export default function SlideCanvas({ question, index, dispatch }) {
  const vis = fieldVisibility(question.type);
  const tileRefs = useRef([]);
  tileRefs.current = [];
  const [mediaOverlayOpen, setMediaOverlayOpen] = useState(false);

  function setField(field, value) {
    dispatch({ type: 'SET_QUESTION_FIELD', index, field, value });
  }

  // Uniformise la hauteur de toutes les cases réponse sur celle de la plus grande
  // (au lieu de laisser chaque ligne de la grille grandir indépendamment) : sinon
  // un texte long sur une seule réponse rend la grille incohérente visuellement.
  // On dimensionne la case (le flex container), pas le textarea lui-même : ça
  // laisse `align-items: center` de .canvas-answer-tile centrer verticalement
  // le texte des réponses plus courtes au lieu de le coller en haut de case.
  // Tourne après le useLayoutEffect de chaque AutoGrowTextarea (effets enfants
  // avant effet parent), donc lit des hauteurs de textarea déjà à jour.
  useLayoutEffect(() => {
    const tiles = tileRefs.current.filter(Boolean);
    if (tiles.length < 2) return;
    tiles.forEach((tile) => { tile.style.height = ''; });
    const maxHeight = Math.max(...tiles.map((tile) => tile.getBoundingClientRect().height));
    tiles.forEach((tile) => {
      tile.style.height = `${maxHeight}px`;
    });
  }, [question.options]);

  return (
    <div className="editor-center">
      <div className="canvas-toolbar">
        <button type="button" className="small secondary" onClick={() => setMediaOverlayOpen(true)}>
          🖼️ {question.media && question.media.url ? "Changer l'image" : 'Ajouter une image'}
        </button>
        {question.media && question.media.url && (
          <button type="button" className="small secondary" onClick={() => setField('media', null)}>
            ✕ Retirer l'image
          </button>
        )}
      </div>

      {mediaOverlayOpen && (
        <MediaPickerOverlay
          currentUrl={question.media && question.media.url}
          onSelect={(url) => {
            setField('media', { type: 'image', url });
            setMediaOverlayOpen(false);
          }}
          onClose={() => setMediaOverlayOpen(false)}
        />
      )}

      <div className="slide-canvas">
        <AutoGrowTextarea
          className="canvas-question-input"
          value={question.question}
          placeholder="Ta question ou le titre de la diapo"
          rows={1}
          maxLength={QUESTION_MAX_LENGTH}
          onChange={(e) => setField('question', e.target.value)}
        />

        {question.media && question.media.url && (
          <img className="question-media" src={question.media.url} alt="" />
        )}

        {vis.showBody && (
          <AutoGrowTextarea
            className="canvas-body-input"
            value={question.body || ''}
            placeholder="Texte libre affiché sur la diapo"
            rows={3}
            maxLength={BODY_MAX_LENGTH}
            onChange={(e) => setField('body', e.target.value)}
          />
        )}

        {vis.showOptions && (
          <div className={`answers-grid ${question.options.length === 2 ? 'two-col-tf' : ''}`}>
            {question.options.map((opt, optIndex) => (
              <div
                className="answer-btn canvas-answer-tile"
                key={optIndex}
                ref={(el) => { tileRefs.current[optIndex] = el; }}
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
                <AutoGrowTextarea
                  className="canvas-answer-input"
                  value={opt}
                  rows={1}
                  disabled={!vis.optionsEditable}
                  placeholder="Texte de la réponse"
                  maxLength={OPTION_MAX_LENGTH}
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

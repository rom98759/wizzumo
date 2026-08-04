// Symboles façon Kahoot associés aux couleurs de ANSWER_COLORS (même ordre :
// rouge/bleu/jaune/vert/teal/rose). Le joueur ne voit que ça pendant la
// question (pas le texte, cf. écran host) : il doit s'y référer via la couleur
// commune aux deux écrans.
const ANSWER_SHAPES = ['▲', '◆', '●', '■', '★', '⬢'];

// Grille de réponses partagée. Côté host : tuiles statiques (non cliquables),
// texte affiché en clair (grand écran partagé, lu par tous les joueurs).
// Côté player : boutons cliquables, sélection gérée par le parent (single vs
// multi-select) qui passe `selected`/`onToggle`/`disabled` ; en phase "open"
// le texte est masqué au profit du symbole+couleur (le joueur regarde l'écran
// host pour lire la réponse), comme sur le vrai Kahoot.
export default function AnswerGrid({
  mode,
  options,
  phase = 'open',
  disabled = false,
  selected = [],
  onToggle,
  correctAnswers,
  counts,
  totalAnswers
}) {
  const isHost = mode === 'host';
  const isReveal = phase === 'reveal';
  const showShapeOnly = !isHost && !isReveal;
  const gridClass = `answers-grid ${options.length === 2 ? 'two-col-tf' : ''}`;

  return (
    <div className={gridClass}>
      {options.map((opt, i) => {
        const isSelected = selected.includes(i);
        const isCorrect = isReveal && correctAnswers ? correctAnswers.includes(i) : false;
        const isWrong = isReveal && correctAnswers ? !correctAnswers.includes(i) : false;
        const classes = [
          'answer-btn',
          isSelected && !isReveal ? 'picked' : '',
          isCorrect ? 'correct' : '',
          isWrong ? 'wrong' : ''
        ].filter(Boolean).join(' ');

        const content = showShapeOnly ? (
          <span className="answer-shape" aria-hidden="true">{ANSWER_SHAPES[i % ANSWER_SHAPES.length]}</span>
        ) : (
          <>
            {opt}
            {isReveal && counts && totalAnswers ? (
              <span className="answer-count-badge">
                {counts[i]} ({Math.round((counts[i] / totalAnswers) * 100)}%)
              </span>
            ) : null}
          </>
        );

        if (isHost) {
          return <div key={i} className={classes}>{content}</div>;
        }

        return (
          <button
            key={i}
            type="button"
            className={classes}
            disabled={disabled}
            aria-label={showShapeOnly ? opt : undefined}
            onClick={() => onToggle && onToggle(i)}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

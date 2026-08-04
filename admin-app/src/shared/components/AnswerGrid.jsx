// Grille de réponses partagée. Côté host : tuiles statiques (non cliquables).
// Côté player : boutons cliquables, sélection gérée par le parent (single vs
// multi-select) qui passe `selected`/`onToggle`/`disabled`.
// phase="reveal" : surlignage correct/faux + badge de répartition si `counts` fourni.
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

        const content = (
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
            onClick={() => onToggle && onToggle(i)}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

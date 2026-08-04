import AnswerGrid from '../../../shared/components/AnswerGrid.jsx';

// Résultats de LA question qui vient d'être posée : bonne réponse + % de
// répartition par option. Le classement général (top 5 animé) est sur l'écran
// suivant, RankingScreen — volontairement pas ici pour ne pas mélanger les deux.
export default function RevealScreen({ reveal, onNext }) {
  const { correctAnswers, options, answerCounts } = reveal;
  const totalAnswers = answerCounts ? answerCounts.reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="game-frame">
      <div className="top-bar">
        <h2 style={{ margin: 0 }}>Résultats</h2>
        <button className="next-btn-top" onClick={onNext}>Suivant ▶</button>
      </div>
      <AnswerGrid
        mode="host"
        options={options}
        phase="reveal"
        correctAnswers={correctAnswers}
        counts={answerCounts}
        totalAnswers={totalAnswers}
      />
    </div>
  );
}

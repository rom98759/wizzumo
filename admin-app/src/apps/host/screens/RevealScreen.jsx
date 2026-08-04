import AnswerGrid from '../../../shared/components/AnswerGrid.jsx';
import Leaderboard from '../../../shared/components/Leaderboard.jsx';

// Portage de host.js:196-216 + graphe de répartition (answerCounts, absent des
// questions de type poll qui gardent leur propre écran PollResultsScreen).
export default function RevealScreen({ reveal, onNext }) {
  const { correctAnswers, options, answerCounts, leaderboard, scoreGap } = reveal;
  const totalAnswers = answerCounts ? answerCounts.reduce((a, b) => a + b, 0) : 0;
  let gapMsg = '';
  if (scoreGap !== null && scoreGap !== undefined && leaderboard.length >= 2) {
    gapMsg = scoreGap === 0
      ? '⚖️ Égalité parfaite entre les deux premiers !'
      : `📊 Seulement ${scoreGap} points d'écart entre les deux premiers !`;
  }

  return (
    <div className="game-frame">
      <div className="top-bar">
        <h2 style={{ margin: 0 }}>Classement</h2>
        <button className="next-btn-top" onClick={onNext}>Question suivante ▶</button>
      </div>
      <AnswerGrid
        mode="host"
        options={options}
        phase="reveal"
        correctAnswers={correctAnswers}
        counts={answerCounts}
        totalAnswers={totalAnswers}
      />
      <p className="gap-msg">{gapMsg}</p>
      <Leaderboard entries={leaderboard} />
    </div>
  );
}

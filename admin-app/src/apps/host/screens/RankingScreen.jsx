import Leaderboard from '../../../shared/components/Leaderboard.jsx';

// Réutilise les données de `reveal` (rank/streak déjà calculés côté serveur) ;
// affichage limité au top 5, le rang/streak reste calculé sur tous les joueurs.
export default function RankingScreen({ reveal, onNext }) {
  const { leaderboard, scoreGap } = reveal;
  const top5 = leaderboard.slice(0, 5);
  const topStreaker = leaderboard.reduce(
    (best, p) => (p.streak > (best?.streak || 0) ? p : best),
    null
  );
  const showStreakBanner = topStreaker && topStreaker.streak >= 3;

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
      {showStreakBanner && (
        <p className="streak-msg">🔥 {topStreaker.name} — {topStreaker.streak} bonnes réponses de suite !</p>
      )}
      <p className="gap-msg">{gapMsg}</p>
      <Leaderboard entries={top5} animate showStreakMessages={false} />
    </div>
  );
}

import Leaderboard from '../../../shared/components/Leaderboard.jsx';

// Écran de classement intermédiaire (nouveau, purement host-local — les
// joueurs restent sur leur écran de résultat individuel, comme sur Kahoot).
// Réutilise les données de `reveal` (rank/rankDelta/streak déjà calculés
// côté serveur), pas de nouvel event socket nécessaire.
export default function RankingScreen({ reveal, onNext }) {
  const topStreaker = reveal.leaderboard.reduce(
    (best, p) => (p.streak > (best?.streak || 0) ? p : best),
    null
  );
  const showStreakBanner = topStreaker && topStreaker.streak >= 3;

  return (
    <div className="game-frame">
      <div className="top-bar">
        <h2 style={{ margin: 0 }}>Classement</h2>
        <button className="next-btn-top" onClick={onNext}>Question suivante ▶</button>
      </div>
      {showStreakBanner && (
        <p className="streak-msg">🔥 {topStreaker.name} — {topStreaker.streak} bonnes réponses de suite !</p>
      )}
      <Leaderboard entries={reveal.leaderboard} animate showStreakMessages={false} />
    </div>
  );
}

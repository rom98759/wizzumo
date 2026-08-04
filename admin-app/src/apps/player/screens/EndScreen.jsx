import Leaderboard from '../../../shared/components/Leaderboard.jsx';

// Pas de flèches de rang ni de messages de streak sur le classement final joueur.
export default function EndScreen({ end, myId }) {
  const me = end.leaderboard.find((p) => p.id === myId);

  return (
    <div className="card">
      <h2>🏁 Partie terminée</h2>
      {me && <p className="muted">Tu termines {me.rank}e avec {me.score} points !</p>}
      <Leaderboard entries={end.leaderboard} showRankDelta={false} showStreakMessages={false} />
    </div>
  );
}

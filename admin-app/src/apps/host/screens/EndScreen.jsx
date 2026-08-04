import Leaderboard from '../../../shared/components/Leaderboard.jsx';

// Portage de host.js:235-248.
export default function EndScreen({ end }) {
  const top3 = end.leaderboard.slice(0, 3);

  return (
    <div className="card">
      <h2>🏆 Résultats finaux</h2>
      <div className="podium">
        {top3.map((p) => (
          <div className={`podium-step podium-${p.rank}`} key={p.id}>
            <div className="avatar">{p.avatar || ''}</div>
            <div className="name">{p.name}</div>
            <div className="score">{p.score} pts</div>
          </div>
        ))}
      </div>
      <Leaderboard entries={end.leaderboard} />
      <button onClick={() => window.location.reload()}>Nouvelle partie</button>
    </div>
  );
}

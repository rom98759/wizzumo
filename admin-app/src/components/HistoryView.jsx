import { useEffect, useState } from 'react';
import { getHistory } from '../api.js';

export default function HistoryView() {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getHistory()
      .then(setHistory)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="admin-card">
      {error && <p className="error-msg">{error}</p>}
      {history === null && !error && <p className="muted">Chargement…</p>}
      {history && history.length === 0 && <p className="muted">Aucune partie jouée pour le moment.</p>}
      {history && history.map((h, i) => {
        const date = new Date(h.playedAt).toLocaleString('fr-FR');
        const top3 = h.leaderboard.slice(0, 3)
          .map((p, rank) => `${rank + 1}. ${p.avatar || ''} ${p.name} (${p.score} pts)`)
          .join(' — ');
        return (
          <div className="history-row" key={i}>
            <strong>{h.quizTitle}</strong>
            <div className="muted">{date} · {h.leaderboard.length} joueur(s)</div>
            <div style={{ marginTop: 6 }}>{top3}</div>
          </div>
        );
      })}
    </div>
  );
}

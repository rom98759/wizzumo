import { Fragment } from 'react';

// Classement générique : reveal, classement intermédiaire animé, et podium/liste
// finale (host) réutilisent ce même composant (remplace renderLeaderboard de
// host.js). `showRankDelta`/`showStreakMessages` à false pour le classement
// final joueur, qui n'affichait ni flèches ni streak dans player.js.
export default function Leaderboard({ entries, animate = false, showRankDelta = true, showStreakMessages = true }) {
  return (
    <div className="leaderboard">
      {entries.map((p, i) => {
        let arrow = null;
        if (showRankDelta && p.rankDelta > 0) arrow = <span className="rank-delta up">▲{p.rankDelta}</span>;
        else if (showRankDelta && p.rankDelta < 0) arrow = <span className="rank-delta down">▼{Math.abs(p.rankDelta)}</span>;
        const showStreak = showStreakMessages && p.streak >= 2;

        return (
          <Fragment key={p.id}>
            <div
              className={`leaderboard-row ${p.rank === 1 ? 'top1' : ''} ${animate ? 'leaderboard-row-animate' : ''}`}
              style={animate ? { animationDelay: `${i * 0.08}s` } : undefined}
            >
              <div className="leaderboard-left">
                <span>{p.rank}. {p.avatar || ''} {p.name}</span>
                {arrow}
              </div>
              <span>{p.score} pts</span>
            </div>
            {showStreak && <div className="streak-msg">🔥 {p.streak} bonnes réponses de suite !</div>}
          </Fragment>
        );
      })}
    </div>
  );
}

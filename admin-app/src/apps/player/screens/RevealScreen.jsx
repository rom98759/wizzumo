// Portage de player.js:172-185.
export default function RevealScreen({ reveal, myId }) {
  const me = reveal.leaderboard.find((p) => p.id === myId);
  if (!me) return <div className="card" />;

  const streakMsg = me.isCorrect && me.streak >= 2 ? `🔥 ${me.streak} bonnes réponses de suite !` : '';

  return (
    <div className="card">
      <h2>{me.isCorrect ? '✅ Bonne réponse !' : '❌ Mauvaise réponse'}</h2>
      <p className="muted">{me.isCorrect ? `+${me.points} points` : '+0 point'}</p>
      <p className="streak-msg">{streakMsg}</p>
      <p className="muted">Ton score total : <b>{me.score}</b></p>
      <p className="muted">Position actuelle : <b>{me.rank}e / {reveal.leaderboard.length}</b></p>
    </div>
  );
}

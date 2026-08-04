// Portage direct de la répartition de sondage de host.js (options + counts -> barres %).
export default function PollResults({ options, counts }) {
  const total = counts.reduce((a, b) => a + b, 0) || 1;

  return (
    <>
      {options.map((opt, i) => {
        const pct = Math.round((counts[i] / total) * 100);
        return (
          <div className="poll-bar-row" key={i}>
            <div className="poll-bar-label">
              <span>{opt}</span>
              <span>{counts[i]} ({pct}%)</span>
            </div>
            <div className="poll-bar-bg">
              <div className="poll-bar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </>
  );
}

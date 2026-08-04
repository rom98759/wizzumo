import PollResults from '../../../shared/components/PollResults.jsx';

// Portage de host.js:219-232.
export default function PollResultsScreen({ poll, onNext }) {
  return (
    <div className="card">
      <div className="top-bar" style={{ maxWidth: 'none' }}>
        <h2 style={{ margin: 0 }}>Résultats du sondage</h2>
        <button className="next-btn-top" onClick={onNext}>Question suivante ▶</button>
      </div>
      <PollResults options={poll.options} counts={poll.counts} />
    </div>
  );
}

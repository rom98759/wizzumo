// Portage de host.js:111-124 + le bloc #screen-content de host.html.
export default function ContentScreen({ content, onNext }) {
  return (
    <div className="card">
      <div className="top-bar">
        <span className="muted">Diapo {content.index + 1}/{content.total}</span>
        <button className="next-btn-top" onClick={onNext}>Suivant ▶</button>
      </div>
      <h2>{content.question}</h2>
      {content.media && content.media.url && (
        <img className="question-media" src={content.media.url} alt="" />
      )}
      <p className="muted">{content.body || ''}</p>
    </div>
  );
}

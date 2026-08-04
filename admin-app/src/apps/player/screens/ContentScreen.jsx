// Portage de player.js:79-90.
export default function ContentScreen({ content }) {
  return (
    <div className="card">
      <h2>{content.question}</h2>
      {content.media && content.media.url && (
        <img className="question-media" src={content.media.url} alt="" />
      )}
      <p className="muted">{content.body || ''}</p>
      <p className="muted">L'hôte va passer à la suite...</p>
    </div>
  );
}

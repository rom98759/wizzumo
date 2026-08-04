export default function ReadingScreen({ reading }) {
  return (
    <div className="game-frame">
      <p className="muted">Question {reading.index + 1}/{reading.total}</p>
      <div className="question-box">{reading.question}</div>
      {reading.media && reading.media.url && (
        <img className="question-media" src={reading.media.url} alt="" />
      )}
    </div>
  );
}

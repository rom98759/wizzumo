export default function ReadingScreen({ reading }) {
  return (
    <div className="card">
      <p className="muted">Prépare-toi...</p>
      <div className="question-box" style={{ fontSize: 20 }}>{reading.question}</div>
    </div>
  );
}

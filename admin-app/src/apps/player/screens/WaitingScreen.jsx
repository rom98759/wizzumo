export default function WaitingScreen({ title }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="muted">En attente que l'hôte démarre la partie...</p>
    </div>
  );
}

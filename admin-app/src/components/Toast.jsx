// Notification discrète en bas de l'écran (auto-save, actions rapides).
// Purement présentationnel : le composant parent gère le délai d'affichage.
export default function Toast({ message, type = 'ok' }) {
  if (!message) return null;
  return (
    <div className={`toast toast-${type}`} role="status">
      {message}
    </div>
  );
}

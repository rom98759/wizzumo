import { useState } from 'react';
import { THEMES } from '../../../shared/themes.js';

// Portage de host.js:61-94, + case à cocher pour surcharger le mélange des
// questions pour cette partie (par défaut = réglage sauvegardé sur le quiz).
export default function LobbyScreen({ roomCode, lobby, players, onStartGame }) {
  const [shuffleQuestions, setShuffleQuestions] = useState(!!lobby.shuffleQuestions);
  const themeLabel = THEMES.find((t) => t.id === lobby.theme)?.label;

  return (
    <div className="card">
      <h2>{lobby.title}</h2>
      {themeLabel && <span className="theme-badge">🎨 {themeLabel}</span>}
      <div className="room-code">{roomCode}</div>
      {lobby.qrDataUrl && (
        <div className="qr-box">
          <img src={lobby.qrDataUrl} alt="QR code" />
        </div>
      )}
      <p className="muted">Rejoindre sur {lobby.joinUrl} avec le code {roomCode}</p>
      <p className="muted">{players.length} joueur(s) connecté(s)</p>
      <div className="player-list">
        {players.map((p) => (
          <div className="player-chip" key={p.id}>
            {p.avatar || ''} {p.name}{p.disconnected ? ' (reconnexion…)' : ''}
          </div>
        ))}
      </div>
      <label className="settings-checkbox" style={{ justifyContent: 'center' }}>
        <input
          type="checkbox"
          checked={shuffleQuestions}
          onChange={(e) => setShuffleQuestions(e.target.checked)}
        />
        Mélanger les questions
      </label>
      <button disabled={players.length === 0} onClick={() => onStartGame(shuffleQuestions)}>
        Démarrer la partie
      </button>
    </div>
  );
}

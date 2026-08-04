import { useState } from 'react';

const AVATARS = ['🙂', '😎', '🤖', '🦊', '🐼', '🐸', '🦁', '🐵', '🦄', '🐙', '🐯', '🐨'];

// Portage de player.js:37-76.
export default function JoinScreen({ error, onJoin }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [localError, setLocalError] = useState('');

  function handleJoin() {
    const cleanCode = code.trim();
    const cleanName = name.trim();
    if (!cleanCode || !cleanName) {
      setLocalError('Entre un code et un pseudo.');
      return;
    }
    setLocalError('');
    onJoin(cleanCode, cleanName, avatar);
  }

  return (
    <div className="card">
      <h1>🎮 Rejoindre</h1>
      <input
        type="text"
        inputMode="numeric"
        maxLength={4}
        placeholder="Code de la partie (4 chiffres)"
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <input
        type="text"
        maxLength={20}
        placeholder="Ton pseudo"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') handleJoin(); }}
      />
      <p className="muted" style={{ marginTop: 14 }}>Choisis ton avatar</p>
      <div className="avatar-grid">
        {AVATARS.map((a) => (
          <div
            key={a}
            className={`avatar-option ${avatar === a ? 'selected' : ''}`}
            onClick={() => setAvatar(a)}
          >
            {a}
          </div>
        ))}
      </div>
      <button onClick={handleJoin}>Rejoindre</button>
      <p className="error-msg">{localError || error}</p>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';

// Barre de temps qui décompte localement (comme host.js/player.js) plutôt que
// de recevoir un tick serveur à chaque frame. `initialRemainingSec` permet de
// reprendre en cours de route (utilisé par la reconnexion) sans changer l'API.
export default function TimerBar({ durationSec, initialRemainingSec }) {
  const [pct, setPct] = useState(100);
  const startRef = useRef(Date.now());

  useEffect(() => {
    const remaining = initialRemainingSec ?? durationSec;
    const elapsedAtStart = Math.max(0, durationSec - remaining);
    startRef.current = Date.now() - elapsedAtStart * 1000;
    setPct(Math.max(0, 100 - (elapsedAtStart / durationSec) * 100));

    const interval = setInterval(() => {
      const elapsed = (Date.now() - startRef.current) / 1000;
      const next = Math.max(0, 100 - (elapsed / durationSec) * 100);
      setPct(next);
      if (next <= 0) clearInterval(interval);
    }, 100);

    return () => clearInterval(interval);
  }, [durationSec, initialRemainingSec]);

  return (
    <div className="timer-bar-bg">
      <div className="timer-bar" style={{ width: `${pct}%` }} />
    </div>
  );
}

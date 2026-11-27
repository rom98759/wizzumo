import { useEffect, useState } from 'react';

/** Counts down locally from the server's remaining time; `key` restarts it (new phase or question). */
export function useCountdown(remainingMs: number, key: string, paused = false): number {
  const [left, setLeft] = useState(remainingMs);
  useEffect(() => {
    setLeft(remainingMs);
    if (paused) return;
    const end = performance.now() + remainingMs;
    const id = setInterval(() => setLeft(Math.max(0, end - performance.now())), 250);
    return () => clearInterval(id);
  }, [remainingMs, key, paused]);
  return left;
}

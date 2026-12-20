import { useEffect } from 'react';

/**
 * Keeps the screen on while `active`: a phone that dims between two questions freezes the page and
 * loses the game. The browser drops the lock whenever the page is hidden, so it is asked again on return.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    let asking = false;
    const request = () => {
      if (asking || document.hidden || (lock && !lock.released)) return;
      asking = true;
      navigator.wakeLock.request('screen').then(
        (l) => {
          asking = false;
          if (alive) lock = l;
          else void l.release();
        },
        // refused (battery saver, no user gesture yet): the game still works, the screen may just dim
        () => {
          asking = false;
        },
      );
    };
    request();
    document.addEventListener('visibilitychange', request);
    // some browsers refuse the lock until the first tap on the page
    document.addEventListener('pointerdown', request);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', request);
      document.removeEventListener('pointerdown', request);
      void lock?.release();
    };
  }, [active]);
}

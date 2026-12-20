import { useEffect } from 'react';
import type { KClient } from './client.ts';
import { resumeAction } from './resume.ts';

/** Reconnects as soon as the page is visible again (see resume.ts); `connect` re-attaches the session. */
export function useResume(socket: KClient): void {
  useEffect(() => {
    let hiddenAt = document.hidden ? Date.now() : null;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
      hiddenAt = null;
      const action = resumeAction(socket.connected, away);
      if (action === 'reconnect') socket.disconnect();
      if (action !== 'none') socket.connect();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [socket]);
}

import type { HostView, PlayerView } from '../../../shared/protocol.ts';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type PlayerSession = { playerId: string; token: string };
export type HostSession = { code: string; hostToken: string };

const playerKey = (code: string) => `kl:player:${code}`;
const HOST_KEY = 'kl:host';
// The remote gets its own key: driving a game from a tab must not make that tab's TV screen resume it.
const REMOTE_KEY = 'kl:remote';

function read<T>(storage: StorageLike, key: string, valid: (v: Record<string, unknown>) => boolean): T | null {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const v: unknown = JSON.parse(raw);
    return v !== null && typeof v === 'object' && valid(v as Record<string, unknown>) ? (v as T) : null;
  } catch {
    return null;
  }
}

const strings = (...keys: string[]) => (v: Record<string, unknown>) => keys.every((k) => typeof v[k] === 'string');

/** Tokens live in sessionStorage: a reload resumes the game, a new tab joins fresh. */
export function createSession(storage: StorageLike) {
  return {
    savePlayer: (code: string, s: PlayerSession) => storage.setItem(playerKey(code), JSON.stringify(s)),
    loadPlayer: (code: string) => read<PlayerSession>(storage, playerKey(code), strings('playerId', 'token')),
    clearPlayer: (code: string) => storage.removeItem(playerKey(code)),
    saveHost: (s: HostSession) => storage.setItem(HOST_KEY, JSON.stringify(s)),
    loadHost: () => read<HostSession>(storage, HOST_KEY, strings('code', 'hostToken')),
    clearHost: () => storage.removeItem(HOST_KEY),
    saveRemote: (s: HostSession) => storage.setItem(REMOTE_KEY, JSON.stringify(s)),
    loadRemote: () => read<HostSession>(storage, REMOTE_KEY, strings('code', 'hostToken')),
    clearRemote: () => storage.removeItem(REMOTE_KEY),
  };
}
export type Session = ReturnType<typeof createSession>;

/** The game a TV page resumes: none when it was opened to launch a quiz (that quiz starts instead). */
export const screenStart = (quizToLaunch: string | null, saved: HostSession | null): HostSession | null => (quizToLaunch ? null : saved);

export function isPlayerView(v: HostView | PlayerView): v is PlayerView {
  return 'me' in v;
}

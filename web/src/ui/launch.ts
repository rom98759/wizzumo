import type { GameMode } from '../../../shared/protocol.ts';
import { AUTO_ADVANCE_S } from '../../../shared/auto.ts';
import type { LaunchOptions } from '../router.ts';

const KEY = 'kl:launch';
const DEFAULTS: LaunchOptions = { shuffle: false, anonymous: false, teams: false, auto: 0 };
type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The options picked last time, so launching the same kind of evening is one click. */
export function readLaunch(storage: Store): LaunchOptions {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? 'null') as Partial<LaunchOptions> | null;
    if (!v || typeof v !== 'object') return DEFAULTS;
    const ok = (k: keyof LaunchOptions) => typeof v[k] === 'boolean';
    if (!(ok('shuffle') && ok('anonymous') && ok('teams'))) return DEFAULTS;
    return { shuffle: v.shuffle!, anonymous: v.anonymous!, teams: v.teams!, auto: typeof v.auto === 'number' && AUTO_ADVANCE_S.includes(v.auto) ? v.auto : 0 };
  } catch {
    return DEFAULTS;
  }
}

export function saveLaunch(storage: Store, o: LaunchOptions): void {
  try {
    storage.setItem(KEY, JSON.stringify(o));
  } catch {
    // storage disabled: the defaults come back next time
  }
}

/** What the server is told when the game is created. */
export const launchSettings = (o: LaunchOptions): { shuffleQuestions: boolean; leaderboard: boolean; mode: GameMode; autoAdvance: number } => ({
  shuffleQuestions: o.shuffle,
  leaderboard: !o.anonymous,
  mode: o.teams ? 'teams' : 'solo',
  autoAdvance: o.auto,
});

import type { PublicQuestion } from '../../../shared/protocol.ts';

/** Everyone up to 5, then one more line per 20 players, at most 7: readable from the sofa. */
export function miniBoardSize(count: number): number {
  return Math.min(count, 5 + Math.min(2, Math.floor(count / 20)));
}

/** Score shown at `progress` (0→1) of the count-up, ease-out so it slows down near the total. */
export function tween(from: number, to: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return Math.round(from + (to - from) * (1 - (1 - p) ** 3));
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export type TvPrefs = { miniBoard: boolean };
const KEY = 'kl:pref:tv';

export function loadTvPrefs(storage: Store): TvPrefs {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? 'null') as Partial<TvPrefs> | null;
    return { miniBoard: typeof v?.miniBoard === 'boolean' ? v.miniBoard : true };
  } catch {
    return { miniBoard: true };
  }
}

export function saveTvPrefs(storage: Store, prefs: TvPrefs): void {
  storage.setItem(KEY, JSON.stringify(prefs));
}

/** The funny line lives on the leaderboard; the reveal keeps it only when no leaderboard comes next. */
export function factOnReveal(type: PublicQuestion['type'], index: number, total: number): boolean {
  return type === 'poll' || index >= total - 1;
}

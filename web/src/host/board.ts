import type { PublicQuestion } from '../../../shared/protocol.ts';

/** Score shown at `progress` (0→1) of the count-up, ease-out so it slows down near the total. */
export function tween(from: number, to: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return Math.round(from + (to - from) * (1 - (1 - p) ** 3));
}

/** The funny line lives on the leaderboard; the reveal keeps it only when no leaderboard comes next. */
export function factOnReveal(type: PublicQuestion['type'], index: number, total: number, showLeaderboard: boolean): boolean {
  if (type === 'word_cloud' || type === 'scale' || type === 'brainstorm') return false; // the cloud, the bars or the wall take the whole screen
  return !showLeaderboard || type === 'poll' || index >= total - 1;
}

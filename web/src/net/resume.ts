/**
 * A phone that locks its screen or switches app freezes the page: its socket can die without the page
 * noticing until the ping timeout (up to ~45 s), while the others already answer. Coming back, it
 * reconnects at once instead.
 */
export const STALE_AFTER_MS = 3000;

export type ResumeAction = 'none' | 'connect' | 'reconnect';

export function resumeAction(connected: boolean, awayMs: number): ResumeAction {
  if (!connected) return 'connect';
  return awayMs >= STALE_AFTER_MS ? 'reconnect' : 'none';
}

import { realClock, type Clock } from '../engine/clock.ts';

const SWEEP_AT = 10_000;

/** Fixed window per key. */
export function createRateLimiter(limit: number, windowMs: number, clock: Clock = realClock) {
  const windows = new Map<string, { count: number; resetAt: number }>();

  function hit(key: string): boolean {
    const now = clock.now();
    if (windows.size > SWEEP_AT) for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
    let w = windows.get(key);
    if (!w || w.resetAt <= now) {
      w = { count: 0, resetAt: now + windowMs };
      windows.set(key, w);
    }
    w.count += 1;
    return w.count <= limit;
  }

  return { hit };
}

export type RateLimiter = ReturnType<typeof createRateLimiter>;

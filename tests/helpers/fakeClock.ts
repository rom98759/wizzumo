import type { Clock } from '../../server/engine/clock.ts';

type Timer = { id: number; at: number; fn: () => void };

/** Deterministic clock: timers only fire when the test advances time. */
export function fakeClock(start = 1_000_000): Clock & { advance(ms: number): void } {
  let now = start;
  let nextId = 1;
  let timers: Timer[] = [];

  return {
    now: () => now,
    setTimeout(fn, ms) {
      const t = { id: nextId++, at: now + Math.max(0, ms), fn };
      timers.push(t);
      return t.id;
    },
    clearTimeout(h) {
      timers = timers.filter((t) => t.id !== h);
    },
    advance(ms) {
      const target = now + ms;
      for (;;) {
        const due = timers.filter((t) => t.at <= target).sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        timers = timers.filter((t) => t !== due);
        now = due.at;
        due.fn();
      }
      now = target;
    },
  };
}

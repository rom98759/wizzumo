import { useEffect, useState } from 'react';
import { tween } from '../host/board.ts';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts from `from` to `to` after `delayMs`; jumps straight to `to` when motion is reduced. */
export function useCountUp(from: number, to: number, delayMs = 0, durationMs = 900): number {
  const [value, setValue] = useState(from === to || reduced() ? to : from);
  useEffect(() => {
    if (from === to || reduced()) return setValue(to);
    setValue(from);
    let raf = 0;
    const timer = setTimeout(() => {
      const start = performance.now();
      const step = (now: number) => {
        const p = (now - start) / durationMs;
        setValue(tween(from, to, p));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delayMs);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [from, to, delayMs, durationMs]);
  return value;
}

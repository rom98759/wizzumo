import { useEffect, useRef } from 'react';
import { COLORS, cannon, rain, stepParticles, type Particle } from './confetti.ts';
import s from './host.module.css';

const TOKENS = ['--accent', '--success', '--ans-1', '--ans-2', '--ans-3'] as const;
/** the same winner is only celebrated once, even when the podium comes back from the results */
let celebrated = '';

/**
 * Two cannons from the bottom corners, then a light rain: the winner has just risen. Coloured with the theme,
 * nothing at all for someone who asked for less motion.
 */
export function Confetti({ game, delayMs }: { game: string; delayMs: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el || celebrated === game || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    celebrated = game;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const style = getComputedStyle(el);
    const colors = TOKENS.map((t) => style.getPropertyValue(t).trim() || 'currentColor');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = el.clientWidth;
    const h = el.clientHeight;
    el.width = w * dpr;
    el.height = h * dpr;
    ctx.scale(dpr, dpr);
    const k = w / 1280;
    let ps: Particle[] = [];
    const timers = [
      setTimeout(() => (ps = ps.concat(cannon(70, { x: 0, y: h }, 1), cannon(70, { x: w, y: h }, -1))), delayMs),
      setTimeout(() => (ps = ps.concat(cannon(40, { x: 0, y: h }, 1), cannon(40, { x: w, y: h }, -1))), delayMs + 900),
      setTimeout(() => (ps = ps.concat(rain(60, w))), delayMs + 1600),
    ];
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ps = stepParticles(ps, dt, w, h);
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = colors[p.color % COLORS]!;
        const size = p.size * k * 1.3;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // a flat strip that seems to flip as it spins
          ctx.scale(1, Math.cos(p.rot * 2) * 0.6 + 0.7);
          ctx.fillRect(-size / 2, -size / 4, size, size / 2);
        }
        ctx.restore();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frame);
    };
  }, [game, delayMs]);
  return <canvas ref={canvas} className={s.confetti} aria-hidden="true" />;
}

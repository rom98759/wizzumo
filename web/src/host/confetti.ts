/** Pure physics for the podium's confetti; drawing is in Confetti.tsx. Units: px and seconds on a 1280-wide screen. */
export type Particle = { x: number; y: number; vx: number; vy: number; size: number; rot: number; vr: number; color: number; life: number; ttl: number; round: boolean };

/** how many colours the drawing cycles through (the theme's accent, success and answer colours) */
export const COLORS = 5;
export const GRAVITY = 900;
const DRAG = 0.6;

type Rnd = () => number;
const between = (r: Rnd, lo: number, hi: number) => lo + r() * (hi - lo);

function piece(r: Rnd, x: number, y: number, vx: number, vy: number, ttl: number): Particle {
  return { x, y, vx, vy, size: between(r, 8, 16), rot: r() * Math.PI * 2, vr: between(r, -9, 9), color: Math.floor(r() * COLORS), life: 1, ttl, round: r() < 0.25 };
}

/** A burst from a bottom corner: `dir` 1 shoots up and to the right, -1 up and to the left. */
export function cannon(count: number, from: { x: number; y: number }, dir: 1 | -1, r: Rnd = Math.random): Particle[] {
  return Array.from({ length: count }, () => {
    const speed = between(r, 700, 1300);
    const angle = between(r, 0.9, 1.45); // from the horizontal, towards the middle of the screen
    return piece(r, from.x, from.y, dir * Math.cos(angle) * speed, -Math.sin(angle) * speed, between(r, 2.6, 4));
  });
}

/** A light fall from above the screen. */
export function rain(count: number, width: number, r: Rnd = Math.random): Particle[] {
  return Array.from({ length: count }, () => piece(r, r() * width, -between(r, 10, 120), between(r, -60, 60), between(r, 80, 220), between(r, 3, 5)));
}

export const alive = (p: Particle, width: number, height: number): boolean => p.life > 0 && p.y < height + 40 && p.x > -80 && p.x < width + 80;

/** One step of `dt` seconds: gravity, air drag on the sideways speed, spin, fading, and dropping what left. */
export function stepParticles(ps: Particle[], dt: number, width: number, height: number): Particle[] {
  return ps
    .map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, vx: p.vx * Math.max(0, 1 - DRAG * dt), vy: p.vy + GRAVITY * dt, rot: p.rot + p.vr * dt, life: p.life - dt / p.ttl }))
    .filter((p) => alive(p, width, height));
}

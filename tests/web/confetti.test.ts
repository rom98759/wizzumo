import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRAVITY, alive, cannon, rain, stepParticles } from '../../web/src/host/confetti.ts';

/** a repeatable "random": 0.1, 0.2 … 0.9, 0.1 … */
const seq = () => {
  let i = 0;
  return () => ((i++ % 9) + 1) / 10;
};

test('a cannon shoots the given number of pieces from its corner, up and towards the middle', () => {
  const left = cannon(40, { x: 0, y: 720 }, 1, seq());
  assert.equal(left.length, 40);
  assert.ok(left.every((p) => p.x === 0 && p.y === 720 && p.vx > 0 && p.vy < 0), 'from the left corner: right and up');
  const right = cannon(10, { x: 1280, y: 720 }, -1, seq());
  assert.ok(right.every((p) => p.vx < 0 && p.vy < 0));
  assert.ok(left.every((p) => p.color >= 0 && p.color < 5 && p.life === 1));
});

test('rain starts above the screen, spread over its width', () => {
  const drops = rain(30, 1280, seq());
  assert.equal(drops.length, 30);
  assert.ok(drops.every((p) => p.y < 0 && p.x >= 0 && p.x <= 1280 && p.vy > 0));
});

test('a piece falls with gravity, drifts, spins, and slowly fades', () => {
  const [p] = cannon(1, { x: 100, y: 500 }, 1, seq());
  const [q] = stepParticles([p!], 0.1, 1280, 720);
  assert.ok(q!.vy > p!.vy, 'gravity pulls it down');
  assert.ok(Math.abs(q!.vy - (p!.vy + GRAVITY * 0.1)) < 1e-9);
  assert.ok(q!.x > p!.x && q!.rot !== p!.rot && q!.life < p!.life);
});

test('pieces that are gone or have fallen off the screen are dropped', () => {
  const [p] = cannon(1, { x: 100, y: 500 }, 1, seq());
  assert.equal(alive({ ...p!, life: 0 }, 1280, 720), false);
  assert.equal(alive({ ...p!, y: 900 }, 1280, 720), false);
  assert.equal(alive(p!, 1280, 720), true);
  assert.deepEqual(stepParticles([{ ...p!, y: 5000 }], 0.016, 1280, 720), []);
});

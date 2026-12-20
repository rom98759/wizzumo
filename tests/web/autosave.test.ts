import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSaver, draftStore, type SaveResult } from '../../web/src/admin/autosave.ts';
import { fakeClock } from '../helpers/fakeClock.ts';

/** A send whose requests the test resolves by hand, to control what is in flight. */
function manualSend() {
  const calls: { value: string; resolve: (r: SaveResult) => void }[] = [];
  const send = (value: string) => new Promise<SaveResult>((resolve) => calls.push({ value, resolve }));
  return { calls, send };
}
const tick = () => new Promise((r) => setImmediate(r));

test('quick edits are sent once, with the latest value', async () => {
  const clock = fakeClock();
  const { calls, send } = manualSend();
  const statuses: string[] = [];
  const saver = createSaver<string>({ send, clock, delayMs: 800, onStatus: (s) => statuses.push(s) });
  saver.schedule('a');
  clock.advance(500);
  saver.schedule('ab');
  clock.advance(500);
  assert.equal(calls.length, 0);
  clock.advance(300);
  assert.deepEqual(calls.map((c) => c.value), ['ab']);
  calls[0]!.resolve('saved');
  await tick();
  assert.deepEqual(statuses, ['pending', 'saving', 'saved']);
});

test('never two saves in flight, and the newest value wins', async () => {
  const clock = fakeClock();
  const { calls, send } = manualSend();
  const saver = createSaver<string>({ send, clock, delayMs: 800, onStatus: () => {} });
  saver.schedule('v1');
  clock.advance(800);
  saver.schedule('v2');
  clock.advance(800);
  saver.schedule('v3');
  clock.advance(800);
  assert.deepEqual(calls.map((c) => c.value), ['v1']);
  calls[0]!.resolve('saved');
  await tick();
  assert.deepEqual(calls.map((c) => c.value), ['v1', 'v3']);
  calls[1]!.resolve('saved');
  await tick();
  assert.equal(calls.length, 2);
});

test('a failed save reports its status and is retried by the next edit or by retry()', async () => {
  const clock = fakeClock();
  const { calls, send } = manualSend();
  const statuses: string[] = [];
  const saver = createSaver<string>({ send, clock, delayMs: 800, onStatus: (s) => statuses.push(s) });
  saver.schedule('x');
  clock.advance(800);
  calls[0]!.resolve('offline');
  await tick();
  assert.equal(statuses.at(-1), 'offline');
  saver.retry();
  assert.deepEqual(calls.map((c) => c.value), ['x', 'x']);
  saver.dispose();
});

test('local drafts round-trip per quiz and ignore broken entries', () => {
  const m = new Map<string, string>();
  const storage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  const store = draftStore(storage, () => 42);
  const draft = { title: 'T', theme: 'classique' as const, dark: false, questions: [] };
  assert.equal(store.load('quiz-1'), null);
  store.save('quiz-1', draft);
  assert.deepEqual(store.load('quiz-1'), { draft, savedAt: 42 });
  assert.equal(store.load('new'), null);
  store.clear('quiz-1');
  assert.equal(store.load('quiz-1'), null);
  m.set('kl:draft:bad', '{nope');
  assert.equal(store.load('bad'), null);
  m.set('kl:draft:shape', JSON.stringify({ savedAt: 1, draft: { title: 3 } }));
  assert.equal(store.load('shape'), null);
});

test('a local draft from an older version gets the renamed theme and the light palette', () => {
  const m = new Map<string, string>([['kl:draft:old', JSON.stringify({ savedAt: 1, draft: { title: 'T', theme: 'plateau', questions: [] } })]]);
  const store = draftStore({ getItem: (k) => m.get(k) ?? null, setItem: () => {}, removeItem: () => {} });
  assert.deepEqual(store.load('old')?.draft, { title: 'T', theme: 'stade', dark: false, questions: [] });
});

test('a save refused because someone else saved first is reported and not sent again on its own', async () => {
  const clock = fakeClock();
  const { calls, send } = manualSend();
  const statuses: string[] = [];
  const saver = createSaver<string>({ send, clock, delayMs: 800, onStatus: (s) => statuses.push(s) });
  saver.schedule('mine');
  clock.advance(800);
  calls[0]!.resolve('conflict');
  await tick();
  clock.advance(10_000);
  assert.equal(calls.length, 1);
  assert.equal(statuses.at(-1), 'conflict');
  saver.retry();
  assert.deepEqual(calls.map((c) => c.value), ['mine', 'mine'], 'keeping my version sends it again');
});

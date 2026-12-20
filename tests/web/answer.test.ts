import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PublicQuestion } from '../../shared/protocol.ts';
import { answerSummary, buildAnswer, enterHint, formatValue, loadPrefs, moveItem, savePrefs, snapSlider, toggleChoice } from '../../web/src/player/answer.ts';

const media = null;

test('toggleChoice replaces in single mode and toggles sorted in multi mode', () => {
  assert.deepEqual(toggleChoice([0], 1, false), [1]);
  assert.deepEqual(toggleChoice([2], 0, true), [0, 2]);
  assert.deepEqual(toggleChoice([0, 2], 2, true), [0]);
});

test('snapSlider clamps, aligns on the step and removes float drift', () => {
  assert.equal(snapSlider(1889.4, 1800, 2000, 1), 1889);
  assert.equal(snapSlider(0.30000000000000004, 0, 1, 0.1), 0.3);
  assert.equal(snapSlider(5000, 1800, 2000, 1), 2000);
  assert.equal(snapSlider(-3, 0, 10, 0.5), 0);
});

test('moveItem swaps with the neighbour and ignores the edges', () => {
  assert.deepEqual(moveItem([0, 1, 2], 0, -1), [0, 1, 2]);
  assert.deepEqual(moveItem([0, 1, 2], 0, 1), [1, 0, 2]);
  assert.deepEqual(moveItem([0, 1, 2], 2, 1), [0, 1, 2]);
});

test('buildAnswer gives the server shape for every scored type', () => {
  const quiz = { type: 'quiz', question: 'q', media, options: ['a', 'b'], multi: true } as PublicQuestion;
  assert.equal(buildAnswer(quiz, { choices: [] }), null);
  assert.deepEqual(buildAnswer(quiz, { choices: [1] }), { choices: [1] });
  const poll = { type: 'poll', question: 'q', media, options: ['a', 'b'], multi: false } as PublicQuestion;
  assert.deepEqual(buildAnswer(poll, { choices: [0] }), { choices: [0] });
  const tf = { type: 'true_false', question: 'q', media } as PublicQuestion;
  assert.deepEqual(buildAnswer(tf, { choices: [1] }), { choices: [1] });
  const slider = { type: 'slider', question: 'q', media, min: 0, max: 10, step: 1, unit: '' } as PublicQuestion;
  assert.deepEqual(buildAnswer(slider, { value: 4.6 }), { value: 5 });
  const open = { type: 'open', question: 'q', media, maxLength: 40 } as PublicQuestion;
  assert.equal(buildAnswer(open, { text: '   ' }), null);
  assert.deepEqual(buildAnswer(open, { text: ' Paris ' }), { text: 'Paris' });
  const order = { type: 'order', question: 'q', media, items: ['x', 'y', 'z'] } as PublicQuestion;
  assert.deepEqual(buildAnswer(order, { order: [2, 0, 1] }), { order: [2, 0, 1] });
});

test('prefs default to the question on the TV only and survive corrupted storage', () => {
  const m = new Map<string, string>();
  const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  assert.deepEqual(loadPrefs(st), { compact: true });
  savePrefs(st, { compact: false });
  assert.deepEqual(loadPrefs(st), { compact: false });
  m.set('kl:pref:compact', '{nope');
  assert.deepEqual(loadPrefs(st), { compact: true });
});

test('the sent answer is recalled in words', () => {
  const quiz: PublicQuestion = { type: 'quiz', question: 'Q', media, options: ['Paris', 'Lyon', 'Nice'], multi: true };
  assert.equal(answerSummary(quiz, { choices: [0, 2] }), 'Paris, Nice');
  assert.equal(answerSummary({ type: 'true_false', question: 'Q', media }, { choices: [1] }), 'Faux');
  assert.equal(answerSummary({ type: 'slider', question: 'Q', media, min: 1800, max: 2000, step: 1, unit: '' }, { value: 1900 }), '1900');
  assert.equal(answerSummary({ type: 'slider', question: 'Q', media, min: 0, max: 100, step: 0.5, unit: 'km' }, { value: 42.5 }), '42,5 km');
  assert.equal(answerSummary({ type: 'open', question: 'Q', media, maxLength: 80 }, { text: 'chien' }), '« chien »');
  assert.equal(answerSummary({ type: 'order', question: 'Q', media, items: ['A', 'B', 'C'] }, { order: [2, 0, 1] }), 'C → A → B');
});

test('slider values read like numbers people write: years without a thousands space', () => {
  assert.equal(formatValue(1900), '1900');
  assert.equal(formatValue(-500), '-500');
  assert.equal(formatValue(12500), '12\u202f500');
  assert.equal(formatValue(3.25), '3,25');
});

test('the Enter key hint never changes while a word is typed: Android restarts the keyboard and drops it', () => {
  // one word only: always « send »
  assert.equal(enterHint(1, 0), 'send');
  // two words: « next » until the first chip, then « send » once the last word is being typed
  assert.equal(enterHint(2, 0), 'next');
  assert.equal(enterHint(2, 1), 'send');
  assert.equal(enterHint(3, 1), 'next');
  assert.equal(enterHint(3, 2), 'send');
});

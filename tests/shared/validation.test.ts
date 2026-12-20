import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateQuiz } from '../../shared/validation.ts';

const allTypes = () => ({
  title: '  Démo  ',
  questions: [
    { type: 'quiz', question: 'Capitale ?', options: ['Paris', 'Lyon'], correct: [0] },
    { type: 'true_false', question: 'Le ciel est bleu', correct: 0 },
    { type: 'poll', question: 'Dessert ?', options: ['Tarte', 'Glace'] },
    { type: 'content', title: 'Pause', body: 'On souffle' },
    { type: 'slider', question: 'Année ?', min: 0, max: 100, step: 1, correct: 42 },
    { type: 'open', question: 'Animal ?', accepted: ['Chat'] },
    { type: 'order', question: 'Trier', items: ['a', 'b', 'c'] },
  ],
});

function issuesFor(raw: unknown) {
  const r = validateQuiz(raw);
  assert.equal(r.ok, false, 'expected validation to fail');
  return r.ok ? [] : r.issues;
}

function withQuestion(q: Record<string, unknown>) {
  return { title: 'T', questions: [q] };
}

test('accepts a minimal quiz of each type and fills defaults', () => {
  const r = validateQuiz(allTypes());
  assert.ok(r.ok, JSON.stringify(!r.ok && r.issues));
  const quiz = r.quiz;
  assert.equal(quiz.title, 'Démo');
  assert.equal(quiz.theme, 'classique');
  assert.equal(quiz.dark, false);
  assert.equal(quiz.questions[0]!.keepPlace, false);
  assert.equal(quiz.questions.length, 7);
  const first = quiz.questions[0]!;
  assert.equal(first.type, 'quiz');
  if (first.type === 'quiz') {
    assert.equal(first.timeLimit, 20);
    assert.equal(first.readTime, 3);
    assert.equal(first.points, 1);
    assert.equal(first.media, null);
    assert.equal(first.shuffleAnswers, false);
  }
  const slider = quiz.questions[4]!;
  assert.equal(slider.type, 'slider');
  if (slider.type === 'slider') {
    assert.equal(slider.margin, 10);
    assert.equal(slider.unit, '');
    assert.equal(slider.strict, false);
  }
  const order = quiz.questions[6]!;
  assert.equal(order.type === 'order' && order.partial, false);
});

test('keeps the scoring options of a slider and an order question', () => {
  const r = validateQuiz({ title: 'T', questions: [
    { type: 'slider', question: 'Q', min: 0, max: 10, correct: 5, strict: true },
    { type: 'order', question: 'Q', items: ['a', 'b', 'c'], partial: true },
  ] });
  assert.ok(r.ok);
  if (!r.ok) return;
  const [slider, order] = r.quiz.questions;
  assert.equal(slider?.type === 'slider' && slider.strict, true);
  assert.equal(order?.type === 'order' && order.partial, true);
});

test('rejects out-of-range correct index', () => {
  const issues = issuesFor(withQuestion({ type: 'quiz', question: 'Q', options: ['a', 'b'], correct: [9] }));
  assert.ok(issues.some((i) => i.path === 'questions.0.correct'), JSON.stringify(issues));
});

test('rejects slider with min >= max', () => {
  const issues = issuesFor(withQuestion({ type: 'slider', question: 'Q', min: 10, max: 10, step: 1, correct: 10 }));
  assert.ok(issues.some((i) => i.path.startsWith('questions.0')));
});

test('rejects order with 2 items', () => {
  const issues = issuesFor(withQuestion({ type: 'order', question: 'Q', items: ['a', 'b'] }));
  assert.ok(issues.some((i) => i.path === 'questions.0.items'));
});

test('rejects empty open accepted', () => {
  const issues = issuesFor(withQuestion({ type: 'open', question: 'Q', accepted: [] }));
  assert.ok(issues.some((i) => i.path === 'questions.0.accepted'));
});

test('rejects unknown type', () => {
  const issues = issuesFor(withQuestion({ type: 'wheel', question: 'Q' }));
  assert.ok(issues.some((i) => i.path === 'questions.0.type'));
});

test('rejects 0 questions', () => {
  const issues = issuesFor({ title: 'T', questions: [] });
  assert.ok(issues.some((i) => i.path === 'questions'));
});

test('rejects unknown theme', () => {
  const issues = issuesFor({ ...allTypes(), theme: 'rainbow' });
  assert.ok(issues.some((i) => i.path === 'theme'));
});

test('issues carry french messages', () => {
  const cases: unknown[] = [
    withQuestion({ type: 'quiz', question: 'Q', options: ['a', 'b'], correct: [9] }),
    withQuestion({ type: 'slider', question: 'Q', min: 10, max: 10, step: 1, correct: 10 }),
    withQuestion({ type: 'order', question: 'Q', items: ['a', 'b'] }),
    withQuestion({ type: 'open', question: 'Q', accepted: [] }),
    withQuestion({ type: 'wheel', question: 'Q' }),
    { title: 'T', questions: [] },
    { ...allTypes(), theme: 'rainbow' },
  ];
  for (const c of cases) {
    for (const issue of issuesFor(c)) {
      assert.ok(issue.message.length > 3, `empty message for ${issue.path}`);
    }
  }
});

test('rejects quiz options beyond 6 and overly long texts', () => {
  const issues = issuesFor(withQuestion({ type: 'quiz', question: 'x'.repeat(201), options: ['1', '2', '3', '4', '5', '6', '7'], correct: [0] }));
  assert.ok(issues.some((i) => i.path === 'questions.0.question'));
  assert.ok(issues.some((i) => i.path === 'questions.0.options'));
});

test('rejects time limits outside bounds and non-object input', () => {
  const issues = issuesFor(withQuestion({ type: 'true_false', question: 'Q', correct: 1, timeLimit: 2 }));
  assert.ok(issues.some((i) => i.path === 'questions.0.timeLimit'));
  assert.ok(issuesFor(null).length > 0);
  assert.ok(issuesFor('quiz').length > 0);
});

test('reads theme ids from before the redesigns as their replacement', () => {
  const moved = { classic: 'classique', neon: 'classique', sombre: 'classique', neutre: 'classique', kermesse: 'classique', plateau: 'stade', stickers: 'riso', entreprise: 'sobre', boite: 'disco' };
  for (const [legacy, now] of Object.entries(moved)) {
    const r = validateQuiz({ ...allTypes(), theme: legacy });
    assert.ok(r.ok);
    assert.equal(r.ok && r.quiz.theme, now);
  }
});

test('keeps the light or dark choice and refuses anything but a boolean', () => {
  const dark = validateQuiz({ ...allTypes(), dark: true });
  assert.equal(dark.ok && dark.quiz.dark, true);
  const bad = validateQuiz({ ...allTypes(), dark: 'oui' });
  assert.ok(!bad.ok && bad.issues.some((i) => i.path === 'dark'));
});

test('keeps a known theme id and rejects an unknown one', () => {
  const r = validateQuiz({ ...allTypes(), theme: 'riso' });
  assert.equal(r.ok && r.quiz.theme, 'riso');
  assert.deepEqual(issuesFor({ ...allTypes(), theme: 'xyz' }), [{ path: 'theme', message: 'Thème inconnu.' }]);
});

test('a brainstorm may have no vote round (votes: 0)', () => {
  const r = validateQuiz({ title: 'T', theme: 'classique', questions: [{ type: 'brainstorm', question: 'Un mot sur la soirée ?', timeLimit: 30, votes: 0 }] });
  assert.ok(r.ok);
  assert.equal((r.quiz.questions[0] as { votes: number }).votes, 0);
});

test('an opinion pin needs no right answer', () => {
  const r = validateQuiz({ title: 'T', theme: 'classique', questions: [{ type: 'pin', question: 'D’où venez-vous ?', timeLimit: 30, board: { kind: 'map', map: 'france' }, opinion: true }] });
  assert.ok(r.ok);
  assert.equal((r.quiz.questions[0] as { opinion?: boolean }).opinion, true);
  const scored = validateQuiz({ title: 'T', theme: 'classique', questions: [{ type: 'pin', question: 'Où ?', timeLimit: 30, board: { kind: 'map', map: 'france' } }] });
  assert.equal(scored.ok, false, 'a scored pin still needs its target');
});

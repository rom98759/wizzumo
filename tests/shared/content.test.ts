import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listItems } from '../../shared/content.ts';
import { validateQuiz } from '../../shared/validation.ts';

const quiz = (slide: Record<string, unknown>) => ({ title: 'T', theme: 'classique', questions: [{ type: 'content', title: 'Titre', body: 'Texte', ...slide }] });

test('a bulleted slide shows one point per non-empty line', () => {
  assert.deepEqual(listItems('Un\n\n  Deux  \nTrois\n'), ['Un', 'Deux', 'Trois']);
  assert.deepEqual(listItems(''), []);
});

test('a slide keeps its layout; the classic one is not written out; an unknown layout is refused', () => {
  const quote = validateQuiz(quiz({ layout: 'quote' }));
  assert.ok(quote.ok);
  assert.equal((quote.quiz.questions[0] as { layout?: string }).layout, 'quote');
  const classic = validateQuiz(quiz({ layout: 'classic' }));
  assert.ok(classic.ok);
  assert.equal('layout' in classic.quiz.questions[0]!, false);
  const bad = validateQuiz(quiz({ layout: 'poster' }));
  assert.equal(bad.ok, false);
  assert.ok(!bad.ok && bad.issues.some((i) => i.path === 'questions.0.layout'));
});

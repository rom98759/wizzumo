import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyTitle, issueLines } from '../../web/src/admin/quizzes.ts';

test('issue lines name the place of each problem in plain french', () => {
  assert.deepEqual(
    issueLines([
      { path: 'title', message: 'Ce texte est obligatoire.' },
      { path: 'questions.2.correct', message: 'Il faut au moins une bonne réponse.' },
      { path: '', message: 'Le quiz doit être un objet JSON.' },
    ]),
    ['Titre : Ce texte est obligatoire.', 'Question 3 : Il faut au moins une bonne réponse.', 'Le quiz doit être un objet JSON.'],
  );
});

test('a copy gets a distinct title that still fits the limit', () => {
  assert.equal(copyTitle('Culture générale'), 'Culture générale (copie)');
  const long = 'x'.repeat(100);
  const c = copyTitle(long);
  assert.ok(c.length <= 100);
  assert.ok(c.endsWith(' (copie)'));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Question, QuestionType } from '../../shared/quiz.ts';
import { validateQuiz } from '../../shared/validation.ts';
import { changeType, editorReducer, fieldError, issuesBySlide, newQuestion, visibleIssues, type Draft, type EditorState } from '../../web/src/admin/editor.ts';

const TYPES: QuestionType[] = ['quiz', 'true_false', 'poll', 'content', 'slider', 'open', 'order'];
const draft = (questions: Question[]): Draft => ({ title: 'Test', theme: 'neutre', shuffleQuestions: false, questions });
const issuesOf = (q: Question) => {
  const r = validateQuiz(draft([q]));
  return r.ok ? [] : r.issues.map((i) => i.path);
};
/** Fill every text the author must write, so only real format problems remain. */
function fill(q: Question): Question {
  const x = structuredClone(q) as Record<string, unknown>;
  if ('question' in x) x.question = 'Q ?';
  if (x.type === 'content') x.title = 'Diapo';
  for (const k of ['options', 'items', 'accepted']) if (Array.isArray(x[k])) x[k] = (x[k] as string[]).map((_, i) => `T${i}`);
  return x as Question;
}

test('a new question of every type only lacks the texts the author has to write', () => {
  for (const type of TYPES) {
    const q = newQuestion(type);
    assert.equal(q.type, type);
    assert.deepEqual(issuesOf(fill(q)), [], `${type} filled`);
    for (const path of issuesOf(q)) assert.match(path, /\.(question|title|options\.\d|items\.\d|accepted\.\d)$/, `${type}: ${path}`);
  }
});

test('changing type keeps text, image and timing and stays valid', () => {
  const quiz = { ...fill(newQuestion('quiz')), question: 'Capitale ?', timeLimit: 42, media: { type: 'image' as const, url: '/uploads/a.png' } } as Question;
  for (const type of TYPES) {
    const q = changeType(quiz, type);
    assert.equal(q.type, type);
    if (type !== 'content') {
      assert.equal((q as { question: string }).question, 'Capitale ?');
      assert.equal((q as { timeLimit: number }).timeLimit, 42);
    } else assert.equal((q as { title: string }).title, 'Capitale ?');
    assert.deepEqual(q.media, quiz.media);
    assert.deepEqual(issuesOf(fill(q)), [], type);
  }
  const poll = changeType(quiz, 'poll');
  assert.deepEqual((poll as { options: string[] }).options, (quiz as { options: string[] }).options);
  assert.equal('correct' in poll, false);
  const back = changeType(poll, 'quiz');
  assert.deepEqual((back as { correct: number[] }).correct, [0]);
});

const start = (n: number, selected = 0): EditorState => ({
  draft: draft(Array.from({ length: n }, (_, i) => ({ ...newQuestion('quiz'), question: `Q${i}` }) as Question)),
  selected,
});
const titles = (s: EditorState) => s.draft.questions.map((q) => (q as { question: string }).question);

test('moving a slide keeps the selected slide selected', () => {
  let s = editorReducer(start(4, 1), { type: 'move', from: 1, to: 3 });
  assert.deepEqual(titles(s), ['Q0', 'Q2', 'Q3', 'Q1']);
  assert.equal(s.selected, 3);
  s = editorReducer(start(4, 2), { type: 'move', from: 0, to: 3 });
  assert.equal(titles(s)[s.selected], 'Q2');
  s = editorReducer(start(4, 2), { type: 'move', from: 3, to: 0 });
  assert.equal(titles(s)[s.selected], 'Q2');
});

test('removing slides keeps a valid selection and duplicating selects the copy', () => {
  let s = editorReducer(start(3, 2), { type: 'remove', index: 2 });
  assert.equal(s.selected, 1);
  s = editorReducer(start(3, 2), { type: 'remove', index: 0 });
  assert.equal(titles(s)[s.selected], 'Q2');
  s = editorReducer(start(1, 0), { type: 'remove', index: 0 });
  assert.equal(s.draft.questions.length, 0);
  assert.equal(s.selected, 0);
  s = editorReducer(start(3, 0), { type: 'duplicate', index: 1 });
  assert.deepEqual(titles(s), ['Q0', 'Q1', 'Q1', 'Q2']);
  assert.equal(s.selected, 2);
  s = editorReducer(start(2, 0), { type: 'add', kind: 'slider' });
  assert.equal(s.selected, 2);
  assert.equal(s.draft.questions[2]!.type, 'slider');
});

test('patch and type change touch only their slide', () => {
  let s = editorReducer(start(2), { type: 'patch', index: 1, changes: { timeLimit: 30 } });
  assert.equal((s.draft.questions[1] as { timeLimit: number }).timeLimit, 30);
  assert.equal((s.draft.questions[0] as { timeLimit: number }).timeLimit, 20);
  s = editorReducer(s, { type: 'type', index: 0, kind: 'open' });
  assert.equal(s.draft.questions[0]!.type, 'open');
  assert.equal(s.draft.questions[1]!.type, 'quiz');
});

test('issues are grouped by slide and found per field', () => {
  const issues = [
    { path: 'title', message: 'Ce texte est obligatoire.' },
    { path: 'questions.2.correct', message: 'Il faut au moins une bonne réponse.' },
    { path: 'questions.2.options.1', message: 'Ce texte est obligatoire.' },
    { path: 'questions.10', message: 'Question invalide.' },
  ];
  const g = issuesBySlide(issues);
  assert.equal(g.quiz.length, 1);
  assert.equal(g.slides.get(2)!.length, 2);
  assert.equal(g.slides.get(10)!.length, 1);
  assert.equal(fieldError(issues, 2, 'correct'), 'Il faut au moins une bonne réponse.');
  assert.equal(fieldError(issues, 2, 'options.1'), 'Ce texte est obligatoire.');
  assert.equal(fieldError(issues, 2, 'question'), undefined);
});

test('an error shows once its field or one of its parts was touched', () => {
  const issues = [
    { path: 'title', message: 'a' },
    { path: 'questions.0.question', message: 'b' },
    { path: 'questions.0.options', message: 'c' },
    { path: 'questions.0.options.1', message: 'd' },
    { path: 'questions.1.question', message: 'e' },
  ];
  const shown = (touched: string[]) => visibleIssues(issues, new Set(touched)).map((i) => i.message);
  assert.deepEqual(shown([]), []);
  assert.deepEqual(shown(['questions.0.question']), ['b']);
  assert.deepEqual(shown(['questions.0.options.1']), ['c', 'd']);
  assert.deepEqual(shown(['title', 'questions.10.question']), ['a']);
});

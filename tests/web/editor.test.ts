import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Question, QuestionType } from '../../shared/quiz.ts';
import { validateQuiz } from '../../shared/validation.ts';
import { changeType, describeIssue, playState, editorHistoryReducer, editorReducer, fieldError, forServer, isBlankSlide, issuesBySlide, newQuestion, undoKey, visibleIssues, type Draft, type EditorState } from '../../web/src/admin/editor.ts';
import { initHistory } from '../../web/src/admin/history.ts';

const TYPES: QuestionType[] = ['quiz', 'true_false', 'poll', 'content', 'slider', 'open', 'order'];
const draft = (questions: Question[]): Draft => ({ title: 'Test', theme: 'classique', dark: false, questions });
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
  const quiz = { ...fill(newQuestion('quiz')), question: 'Capitale ?', timeLimit: 42, media: { type: 'image' as const, url: '/uploads/a.png', place: 'auto' as const, start: 0 } } as Question;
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

test('a slide with nothing written is blank, one word is enough to make it count', () => {
  for (const type of TYPES) {
    const blank = newQuestion(type);
    assert.equal(isBlankSlide(blank), true, type);
    assert.equal(isBlankSlide(fill(blank)), false, type);
  }
  const q = newQuestion('quiz') as Extract<Question, { type: 'quiz' }>;
  assert.equal(isBlankSlide({ ...q, options: ['', 'Paris'] }), false);
  assert.equal(isBlankSlide({ ...q, media: { type: 'image', url: '/uploads/a.png', place: 'auto', start: 0 } }), false);
});

test('blank slides are left out of what is saved, so they never block the rest', () => {
  const full = draft([fill(newQuestion('quiz')), newQuestion('open'), fill(newQuestion('order'))]);
  const sent = forServer(full);
  assert.deepEqual(sent.questions.map((q) => q.type), ['quiz', 'order']);
  assert.equal(validateQuiz(sent).ok, true);
  assert.equal(forServer(draft([newQuestion('quiz')])).questions.length, 1, 'an all-blank quiz is kept so its problems show');
});

test('every problem says which slide and which field, in words', () => {
  const qs = [newQuestion('quiz'), newQuestion('slider')];
  assert.deepEqual(describeIssue({ path: 'title', message: 'm' }, qs), { slide: null, field: 'Titre du quiz' });
  assert.deepEqual(describeIssue({ path: 'questions.0.options.1', message: 'm' }, qs), { slide: 0, field: 'Réponse 2' });
  assert.deepEqual(describeIssue({ path: 'questions.0.correct', message: 'm' }, qs), { slide: 0, field: 'Bonne réponse' });
  assert.deepEqual(describeIssue({ path: 'questions.1.max', message: 'm' }, qs), { slide: 1, field: 'Maximum' });
  assert.deepEqual(describeIssue({ path: 'questions', message: 'm' }, qs), { slide: null, field: 'Diapos' });
});

test('typing coalesces into one undo step per field, clicks and slide changes do not', () => {
  assert.equal(undoKey({ type: 'select', index: 1 }), null);
  assert.equal(undoKey({ type: 'title', value: 'a' }), 'title');
  assert.equal(undoKey({ type: 'patch', index: 2, changes: { question: 'a' } }), 'patch:2:question');
  assert.equal(undoKey({ type: 'patch', index: 2, changes: { options: ['a', ''] } }), 'patch:2:options');
  assert.equal(undoKey({ type: 'patch', index: 2, changes: { correct: [1] } }), '');
  assert.equal(undoKey({ type: 'add', kind: 'quiz' }), '');
});

test('undo brings back the change and the slide it was made on', () => {
  const two = draft([fill(newQuestion('quiz')), fill(newQuestion('open'))]);
  let h = editorHistoryReducer(initHistory({ draft: two, selected: 0 }), { type: 'reset', draft: two });
  h = editorHistoryReducer(h, { type: 'do', action: { type: 'select', index: 1 }, at: 0 });
  h = editorHistoryReducer(h, { type: 'do', action: { type: 'patch', index: 1, changes: { question: 'Changée' } }, at: 10 });
  h = editorHistoryReducer(h, { type: 'do', action: { type: 'select', index: 0 }, at: 20 });
  h = editorHistoryReducer(h, { type: 'undo' });
  assert.equal(h.present.selected, 1);
  assert.equal((h.present.draft.questions[1] as { question: string }).question, 'Q ?');
});

test('« Jouer » leads to the problems while the quiz is incomplete, waits for the save, then plays', () => {
  assert.equal(playState(null, 'invalid', false), 'fix');
  assert.equal(playState('q1', 'saved', false), 'fix');
  assert.equal(playState(null, 'pending', true), 'wait');
  assert.equal(playState('q1', 'saving', true), 'wait');
  assert.equal(playState('q1', 'conflict', true), 'wait');
  assert.equal(playState('q1', 'saved', true), 'play');
  assert.equal(playState('q1', 'offline', true), 'play');
});

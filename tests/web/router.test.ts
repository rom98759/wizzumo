import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageTitle, parseRoute } from '../../web/src/router.ts';

test('player route reads the code from the query string', () => {
  assert.deepEqual(parseRoute('/', '?code=482913', ''), { name: 'player', code: '482913' });
  assert.deepEqual(parseRoute('/', '', ''), { name: 'player', code: null });
});

test('host and remote routes', () => {
  assert.deepEqual(parseRoute('/host', '', ''), { name: 'host', quiz: null });
  assert.deepEqual(parseRoute('/host/', '', ''), { name: 'host', quiz: null });
  assert.deepEqual(parseRoute('/host', '?quiz=culture-generale', ''), { name: 'host', quiz: 'culture-generale' });
  assert.deepEqual(parseRoute('/host/remote', '', '#code=482913&token=abc'), { name: 'remote', code: '482913', token: 'abc' });
  assert.deepEqual(parseRoute('/host/remote', '', ''), { name: 'remote', code: null, token: null });
});

test('unknown path is not found', () => {
  assert.deepEqual(parseRoute('/nope', '', ''), { name: 'notFound' });
});

test('admin routes', () => {
  assert.deepEqual(parseRoute('/admin', '', ''), { name: 'admin', page: { view: 'list' } });
  assert.deepEqual(parseRoute('/admin/', '', ''), { name: 'admin', page: { view: 'list' } });
  assert.deepEqual(parseRoute('/admin/new', '', ''), { name: 'admin', page: { view: 'new' } });
  assert.deepEqual(parseRoute('/admin/history', '', ''), { name: 'admin', page: { view: 'history' } });
  assert.deepEqual(parseRoute('/admin/games', '', ''), { name: 'admin', page: { view: 'games' } });
  assert.deepEqual(parseRoute('/admin/quiz/culture-generale', '', ''), { name: 'admin', page: { view: 'edit', id: 'culture-generale' } });
  assert.deepEqual(parseRoute('/admin/quiz/a%20b', '', ''), { name: 'admin', page: { view: 'edit', id: 'a b' } });
  assert.deepEqual(parseRoute('/admin/nope', '', ''), { name: 'notFound' });
});

test('each page has its own tab title', () => {
  assert.equal(pageTitle({ name: 'player', code: null }), 'Rejoindre · Kahoot Local');
  assert.equal(pageTitle({ name: 'host', quiz: null }), 'Écran TV · Kahoot Local');
  assert.equal(pageTitle({ name: 'admin', page: { view: 'history' } }), 'Historique · Kahoot Local');
  assert.equal(pageTitle({ name: 'admin', page: { view: 'edit', id: 'x' } }), 'Éditeur · Kahoot Local');
  assert.equal(pageTitle({ name: 'notFound' }), 'Page introuvable · Kahoot Local');
});

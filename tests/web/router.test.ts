import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchPath, pageTitle, parseRoute } from '../../web/src/router.ts';

test('player route reads the code from the query string', () => {
  assert.deepEqual(parseRoute('/', '?code=482913', ''), { name: 'player', code: '482913' });
  assert.deepEqual(parseRoute('/', '', ''), { name: 'player', code: null });
});

test('host and remote routes', () => {
  assert.deepEqual(parseRoute('/host', '', ''), { name: 'host', quiz: null, launch: null, join: null });
  assert.deepEqual(parseRoute('/host/', '', ''), { name: 'host', quiz: null, launch: null, join: null });
  assert.deepEqual(parseRoute('/host', '?quiz=culture-generale', ''), { name: 'host', quiz: 'culture-generale', launch: null, join: null });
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
  assert.deepEqual(parseRoute('/admin/history/0b5e7c1a-2f4d-4c3b-9a8e-1d2c3b4a5f6e', '', ''), { name: 'admin', page: { view: 'played', id: '0b5e7c1a-2f4d-4c3b-9a8e-1d2c3b4a5f6e' } });
  assert.deepEqual(parseRoute('/admin/history/a/b', '', ''), { name: 'notFound' });
  assert.deepEqual(parseRoute('/admin/quiz/culture-generale', '', ''), { name: 'admin', page: { view: 'edit', id: 'culture-generale' } });
  assert.deepEqual(parseRoute('/admin/quiz/a%20b', '', ''), { name: 'admin', page: { view: 'edit', id: 'a b' } });
  assert.deepEqual(parseRoute('/admin/nope', '', ''), { name: 'notFound' });
});

test('each page has its own tab title', () => {
  assert.equal(pageTitle({ name: 'player', code: null }), 'Rejoindre · Wizzumo');
  assert.equal(pageTitle({ name: 'host', quiz: null, launch: null, join: null }), 'Écran TV · Wizzumo');
  assert.equal(pageTitle({ name: 'admin', page: { view: 'history' } }), 'Historique · Wizzumo');
  assert.equal(pageTitle({ name: 'admin', page: { view: 'edit', id: 'x' } }), 'Éditeur · Wizzumo');
  assert.equal(pageTitle({ name: 'admin', page: { view: 'played', id: 'x' } }), 'Partie jouée · Wizzumo');
  assert.equal(pageTitle({ name: 'notFound' }), 'Page introuvable · Wizzumo');
});

test('the launch link carries the game options chosen before playing', () => {
  const path = launchPath('quiz du dimanche', { shuffle: true, anonymous: false, teams: true, auto: 10 }, 'http://192.168.1.133:3000');
  assert.equal(path, '/host?quiz=quiz%20du%20dimanche&shuffle=1&anonymous=0&teams=1&auto=10&join=http%3A%2F%2F192.168.1.133%3A3000');
  const [pathname, search] = path.split('?') as [string, string];
  assert.deepEqual(parseRoute(pathname, `?${search}`, ''), {
    name: 'host',
    quiz: 'quiz du dimanche',
    launch: { shuffle: true, anonymous: false, teams: true, auto: 10 },
    join: 'http://192.168.1.133:3000',
  });
  assert.equal(launchPath('x', { shuffle: false, anonymous: false, teams: false, auto: 0 }, null), '/host?quiz=x&shuffle=0&anonymous=0&teams=0&auto=0');
});

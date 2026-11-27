import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from '../../web/src/router.ts';

test('player route reads the code from the query string', () => {
  assert.deepEqual(parseRoute('/', '?code=482913', ''), { name: 'player', code: '482913' });
  assert.deepEqual(parseRoute('/', '', ''), { name: 'player', code: null });
});

test('host and remote routes', () => {
  assert.deepEqual(parseRoute('/host', '', ''), { name: 'host' });
  assert.deepEqual(parseRoute('/host/', '', ''), { name: 'host' });
  assert.deepEqual(parseRoute('/host/remote', '', '#code=482913&token=abc'), { name: 'remote', code: '482913', token: 'abc' });
  assert.deepEqual(parseRoute('/host/remote', '', ''), { name: 'remote', code: null, token: null });
});

test('unknown path is not found', () => {
  assert.deepEqual(parseRoute('/nope', '', ''), { name: 'notFound' });
});

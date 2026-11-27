import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clientIp } from '../../server/http/clientIp.ts';

test('clientIp takes the address added by the outermost trusted proxy', () => {
  assert.equal(clientIp('10.0.0.2', '1.1.1.1, 172.18.0.1', 1), '172.18.0.1');
  assert.equal(clientIp('10.0.0.2', '1.1.1.1, 172.18.0.1', 2), '1.1.1.1');
});

test('clientIp ignores the header without trusted hops or when it is missing', () => {
  assert.equal(clientIp('10.0.0.2', '1.1.1.1, 172.18.0.1', 0), '10.0.0.2');
  assert.equal(clientIp('10.0.0.2', undefined, 1), '10.0.0.2');
});

test('clientIp with more hops than entries gives the first entry', () => {
  assert.equal(clientIp('10.0.0.2', '1.1.1.1, 172.18.0.1', 5), '1.1.1.1');
  assert.equal(clientIp('10.0.0.2', ['1.1.1.1', '172.18.0.1'], 1), '172.18.0.1');
});

test('TRUST_PROXY must be a whole number of hops, else 0', async () => {
  const { loadConfig } = await import('../../server/config.ts');
  assert.equal(loadConfig({}).trustProxy, 0);
  assert.equal(loadConfig({ TRUST_PROXY: '2' }).trustProxy, 2);
  assert.equal(loadConfig({ TRUST_PROXY: 'true' }).trustProxy, 0);
  assert.equal(loadConfig({ TRUST_PROXY: '-1' }).trustProxy, 0);
});

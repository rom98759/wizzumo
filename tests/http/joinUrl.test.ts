import { test } from 'node:test';
import assert from 'node:assert/strict';
import type os from 'node:os';
import { parseJoinBase, resolveJoinBase } from '../../server/http/joinUrl.ts';

type Ifaces = NodeJS.Dict<os.NetworkInterfaceInfo[]>;

const v4 = (address: string, internal = false): os.NetworkInterfaceInfo => ({
  address,
  netmask: '255.255.255.0',
  family: 'IPv4',
  mac: '00:00:00:00:00:00',
  internal,
  cidr: `${address}/24`,
});

const lan: Ifaces = {
  lo: [v4('127.0.0.1', true)],
  docker0: [v4('172.17.0.1')],
  'br-1234': [v4('172.18.0.1')],
  wlan0: [v4('192.168.1.42')],
};

const base = { publicUrl: null, hostOrigin: null, port: 3000, inDocker: false, interfaces: {} as Ifaces };

test('public url wins and loses its trailing slash', () => {
  assert.deepEqual(resolveJoinBase({ ...base, publicUrl: 'https://quiz.example.org/', interfaces: lan }), {
    base: 'https://quiz.example.org',
    certain: true,
  });
});

test('a non-local host origin is used as is', () => {
  assert.deepEqual(resolveJoinBase({ ...base, hostOrigin: 'http://192.168.1.10:3000', inDocker: true }), {
    base: 'http://192.168.1.10:3000',
    certain: true,
  });
});

test('localhost origin falls back to the LAN interface, skipping docker bridges', () => {
  assert.deepEqual(resolveJoinBase({ ...base, hostOrigin: 'http://localhost:3000', interfaces: lan }), {
    base: 'http://192.168.1.42:3000',
    certain: true,
  });
  assert.deepEqual(
    resolveJoinBase({ ...base, hostOrigin: 'http://127.0.0.1:3000', interfaces: { eth0: [v4('10.0.0.5')], wlan0: [v4('192.168.0.7')] } }).base,
    'http://192.168.0.7:3000',
  );
});

test('inside docker with a localhost origin the address is uncertain', () => {
  assert.deepEqual(resolveJoinBase({ ...base, hostOrigin: 'http://localhost:8080', inDocker: true, interfaces: lan }), {
    base: 'http://localhost:3000',
    certain: false,
  });
});

test('no usable interface gives localhost, uncertain', () => {
  assert.deepEqual(resolveJoinBase({ ...base, hostOrigin: 'http://[::1]:3000', interfaces: { lo: [v4('127.0.0.1', true)] } }), {
    base: 'http://localhost:3000',
    certain: false,
  });
});

test('a typed join address keeps its path, drops the trailing slash, and must be http(s)', () => {
  assert.equal(parseJoinBase('http://192.168.1.50:3000/'), 'http://192.168.1.50:3000');
  assert.equal(parseJoinBase(' https://quiz.example.org/soiree/ '), 'https://quiz.example.org/soiree');
  assert.equal(parseJoinBase('javascript:alert(1)'), null);
  assert.equal(parseJoinBase('192.168.1.50'), null);
  assert.equal(parseJoinBase(''), null);
});

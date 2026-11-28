import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODE_KEY, readModePref, resolveMode, toggledPref } from '../../web/src/ui/mode.ts';

const store = (v: string | null) => ({ getItem: (k: string) => (k === MODE_KEY ? v : null) });

test('follows the system until the user picks a mode', () => {
  assert.equal(resolveMode('auto', true), 'dark');
  assert.equal(resolveMode('auto', false), 'light');
  assert.equal(resolveMode('light', true), 'light');
  assert.equal(resolveMode('dark', false), 'dark');
});

test('reads a stored choice and ignores anything else', () => {
  assert.equal(readModePref(store('dark')), 'dark');
  assert.equal(readModePref(store('light')), 'light');
  assert.equal(readModePref(store('purple')), 'auto');
  assert.equal(readModePref(store(null)), 'auto');
  assert.equal(readModePref({ getItem: () => { throw new Error('blocked'); } }), 'auto');
});

test('the toggle switches to the opposite of what is shown', () => {
  assert.equal(toggledPref('light'), 'dark');
  assert.equal(toggledPref('dark'), 'light');
});

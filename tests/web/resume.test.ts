import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STALE_AFTER_MS, resumeAction } from '../../web/src/net/resume.ts';

test('a dropped socket reconnects at once when the page comes back', () => {
  assert.equal(resumeAction(false, 0), 'connect');
  assert.equal(resumeAction(false, 60_000), 'connect');
});

test('a socket that looks alive after a long absence is rebuilt: it may be dead without knowing it', () => {
  assert.equal(resumeAction(true, STALE_AFTER_MS), 'reconnect');
  assert.equal(resumeAction(true, 120_000), 'reconnect');
});

test('a quick glance at another app keeps the connection', () => {
  assert.equal(resumeAction(true, 0), 'none');
  assert.equal(resumeAction(true, STALE_AFTER_MS - 1), 'none');
});

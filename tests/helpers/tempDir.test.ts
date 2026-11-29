import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

test('temporary folders made by a test file are removed when it ends', () => {
  const out = execFileSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/helpers/fixtures/usesTempDir.ts'], {
    encoding: 'utf8',
    // run as a standalone file, not as a child of this test runner (which would swallow its output)
    env: { ...process.env, NODE_TEST_CONTEXT: undefined },
  });
  const dir = /DIR=(\S+)/.exec(out)?.[1];
  assert.ok(dir, out);
  assert.equal(fs.existsSync(dir), false, `${dir} is still there`);
});

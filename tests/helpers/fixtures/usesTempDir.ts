// Run on its own by tempDir.test.ts: prints the folder it made, which must be gone once the file is done.
import { test } from 'node:test';
import fs from 'node:fs';
import { tempDir } from '../tempDir.ts';

test('makes a folder', () => {
  const dir = tempDir('fixture');
  fs.writeFileSync(`${dir}/a.json`, '{}');
  console.log(`DIR=${dir}`);
});

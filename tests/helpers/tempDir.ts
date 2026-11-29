import { after } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const made: string[] = [];
// once per test file (each runs in its own process): nothing is left behind in the system temp folder
after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
});

/** A fresh empty folder, removed when the test file ends. */
export function tempDir(name: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `kl-${name}-`));
  made.push(dir);
  return dir;
}

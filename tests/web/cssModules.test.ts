import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const WEB = path.resolve(import.meta.dirname, '../../web/src');

const modules = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? modules(p) : e.name.endsWith('.module.css') ? [p] : [];
  });

/** Bare `.name {` rules outside any at-rule: one class written twice is usually two components sharing a name. */
export function twiceDefined(css: string): string[] {
  const seen = new Map<string, number>();
  let depth = 0;
  for (const line of css.split('\n')) {
    if (depth === 0) {
      const bare = /^\.([\w-]+) \{/.exec(line);
      const name = bare?.[1];
      if (name) seen.set(name, (seen.get(name) ?? 0) + 1);
    }
    for (const ch of line) {
      if (ch === '{' && (depth > 0 || line.startsWith('@'))) depth++;
      else if (ch === '}' && depth > 0) depth--;
    }
  }
  return [...seen].filter(([, n]) => n > 1).map(([name]) => name);
}

test('twiceDefined finds a class written twice, not one repeated inside @media', () => {
  assert.deepEqual(twiceDefined('.cloud { display: flex; }\n.cloud { container-type: size; }\n'), ['cloud']);
  assert.deepEqual(twiceDefined('.a { color: red; }\n@media (x) {\n  .a { color: blue; }\n}\n.a:hover { color: green; }\n'), []);
});

test('no CSS module defines the same class twice', () => {
  for (const file of modules(WEB)) {
    assert.deepEqual(twiceDefined(fs.readFileSync(file, 'utf8')), [], path.relative(WEB, file));
  }
});

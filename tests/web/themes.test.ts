import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { THEME_IDS } from '../../shared/themes.ts';
import { contrast, tokens } from '../helpers/contrast.ts';

const UI = path.resolve(import.meta.dirname, '../../web/src/ui');
const base = fs.readFileSync(path.join(UI, 'tokens.css'), 'utf8');
const light = tokens(base, /^:root\s*\{/m);
const dark = { ...light, ...tokens(base, /prefers-color-scheme: dark\)\s*\{\s*:root\s*\{/) };

// Body text and answer labels need 4.5:1; discreet labels and big accent words 3:1 (large text / UI).
const PAIRS: [string, string, number][] = [
  ['--text', '--bg', 4.5], ['--text-2', '--bg', 4.5], ['--text', '--surface', 4.5], ['--text', '--surface-2', 4.5],
  ['--text-3', '--bg', 3], ['--accent', '--bg', 3], ['--accent-fg', '--accent', 4.5],
  ['--success', '--bg', 3], ['--danger', '--danger-soft', 4.5], ['--success', '--success-soft', 3],
  ['--on-ans-1', '--ans-1', 4.5], ['--on-ans-2', '--ans-2', 4.5], ['--on-ans-3', '--ans-3', 4.5], ['--on-ans-4', '--ans-4', 4.5],
];

function check(name: string, t: Record<string, string>) {
  for (const [fg, bg, min] of PAIRS) {
    const c = contrast(t[fg]!, t[bg]!);
    assert.ok(c >= min, `${name}: ${fg} on ${bg} = ${c.toFixed(2)} < ${min}`);
  }
}

test('the neutral theme is readable in light and dark', () => {
  check('neutre clair', light);
  check('neutre sombre', dark);
});

for (const id of THEME_IDS.filter((x) => x !== 'neutre')) {
  test(`theme ${id} has its file, its title font and readable colours`, () => {
    const file = path.join(UI, 'themes', `${id}.css`);
    assert.ok(fs.existsSync(file), `${id}.css missing`);
    const css = fs.readFileSync(file, 'utf8');
    const own = tokens(css, new RegExp(`\\[data-theme="${id}"\\]\\s*\\{`));
    assert.ok(own['--font-display'], `${id} sets --font-display`);
    // A theme has one fixed palette: it must hold over both the light and the dark neutral defaults.
    check(`${id} (sur clair)`, { ...light, ...own });
    check(`${id} (sur sombre)`, { ...dark, ...own });
  });
}

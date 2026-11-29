import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AwardKind, Fact } from '../../shared/protocol.ts';
import { formatPoints, formatRank, formatSeconds } from '../../web/src/i18n/format.ts';
import { awardLine, factLine } from '../../web/src/i18n/fr.ts';

const name = (id: string) => ({ p1: 'Kevin', p2: 'Léa' })[id] ?? '?';

test('numbers use french grouping and decimals', () => {
  assert.equal(formatPoints(2610), '2 610');
  assert.equal(formatPoints(0), '0');
  assert.equal(formatSeconds(2100), '2,1 s');
  assert.equal(formatRank(1), '1er');
  assert.equal(formatRank(2), '2e');
});

const facts: Fact[] = [
  { kind: 'overtake', playerId: 'p1', overtakenId: 'p2' },
  { kind: 'streak', playerId: 'p1', count: 4 },
  { kind: 'coldStreak', playerId: 'p1', count: 3 },
  { kind: 'fastest', playerId: 'p1', ms: 2100 },
  { kind: 'lonely', playerId: 'p1' },
  { kind: 'nobody' },
];

test('every fact gives a line with a highlighted keyword and the player name', () => {
  for (const f of facts) {
    const seen = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const l = factLine(f, name, seed);
      assert.notEqual(l.highlight, '', f.kind);
      const full = l.before + l.highlight + l.after;
      seen.add(full);
      if (f.kind !== 'nobody') assert.ok(full.includes('Kevin'), `${f.kind}: ${full}`);
      assert.doesNotMatch(full, /\s[.,]|\s{2}/, `${f.kind}: ${full}`);
    }
    // the same situation is not told the same way all game long
    assert.ok(seen.size >= 2, `${f.kind} has a single wording`);
  }
  const o = factLine(facts[0]!, name);
  assert.ok((o.before + o.highlight + o.after).includes('Léa'));
});

test('every award has a title with the player name', () => {
  const kinds: AwardKind[] = ['fastest', 'lanterneRouge', 'pollKing', 'bestStreak', 'mvp'];
  for (const kind of kinds) {
    const a = awardLine({ kind, playerId: 'p1', teamId: 't1' }, name, () => 'Les Crêpes');
    assert.ok(a.title.includes('Kevin'), kind);
    assert.notEqual(a.detail, '');
  }
});

test('every result line reads as a sentence, with the right agreement', async () => {
  const { myLine } = await import('../../web/src/i18n/fr.ts');
  const kinds = [
    { kind: 'fastest' }, { kind: 'beat', name: 'Kevin', seconds: 2 }, { kind: 'beat', name: 'Kevin', seconds: 0 }, { kind: 'alone' },
    { kind: 'everyone' }, { kind: 'crowd', wrong: 2, others: 4 }, { kind: 'onlyMe' }, { kind: 'nobody' }, { kind: 'late' },
  ] as const;
  for (const l of kinds) for (const seed of [0, 1]) assert.match(myLine(l, seed), /[.!]$/);
  assert.equal(myLine({ kind: 'beat', name: 'Kevin', seconds: 2 }), 'Plus rapide que Kevin, de 2 secondes.');
  assert.equal(myLine({ kind: 'crowd', wrong: 2, others: 4 }), 'Rassure-toi, la moitié du salon s’est trompée aussi.');
  assert.equal(myLine({ kind: 'crowd', wrong: 1, others: 4 }), 'Rassure-toi, un autre s’est trompé aussi.');
});

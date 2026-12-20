import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEME_IDS } from '../../shared/themes.ts';
import type { Question } from '../../shared/quiz.ts';
import { newQuestion } from '../../web/src/admin/editor.ts';
import { CARDS, CARD_ORDER, OWN_SETTINGS, THEME_GROUPS, TYPE_GROUPS, TYPE_ORDER, cardOf, clampWidth, gridMove, overlays, readSide, themeColumns, withCard } from '../../web/src/admin/sidePanel.ts';

test('every card is in exactly one group, every slide type has a card, and so is every theme', () => {
  const cards = TYPE_GROUPS.flatMap((g) => g.cards);
  assert.equal(cards.length, new Set(cards).size);
  assert.deepEqual(cards, CARD_ORDER);
  assert.deepEqual(new Set(cards.map((c) => CARDS[c].type)), new Set(TYPE_ORDER));
  const themes = THEME_GROUPS.flatMap((g) => g.themes);
  assert.equal(themes.length, new Set(themes).size);
  assert.deepEqual(new Set(themes), new Set(THEME_IDS));
});

test('the panel is 280 to 480 px wide and never more than 35 % of the window', () => {
  assert.equal(clampWidth(600, 1920), 480);
  assert.equal(clampWidth(200, 1920), 280);
  assert.equal(clampWidth(480, 1000), 350);
  assert.equal(clampWidth(480, 600), 280);
});

test('under 1100 px the panel covers the stage instead of pushing it', () => {
  assert.equal(overlays(1099), true);
  assert.equal(overlays(1100), false);
});

test('the open tool and width are remembered; anything unreadable opens Propriétés at 320', () => {
  const fallback = { tool: 'props', width: 320 };
  assert.deepEqual(readSide(null), fallback);
  assert.deepEqual(readSide('oops'), fallback);
  assert.deepEqual(readSide('{"tool":"nope","width":300}'), fallback);
  assert.deepEqual(readSide('{"tool":"themes","width":400}'), { tool: 'themes', width: 400 });
  assert.deepEqual(readSide('{"tool":null,"width":400}'), { tool: null, width: 400 });
});

test('arrow keys move through the type grid and stop at its edges', () => {
  assert.equal(gridMove(0, 'ArrowRight', 3, 11), 1);
  assert.equal(gridMove(1, 'ArrowDown', 3, 11), 4);
  assert.equal(gridMove(10, 'ArrowDown', 3, 11), 10);
  assert.equal(gridMove(0, 'ArrowUp', 3, 11), 0);
  assert.equal(gridMove(5, 'End', 3, 11), 10);
  assert.equal(gridMove(5, 'x', 3, 11), 5);
});

test('a wide panel shows themes in three columns', () => {
  assert.equal(themeColumns(419), 2);
  assert.equal(themeColumns(420), 3);
});

test('only types with their own settings get a titled block', () => {
  assert.equal(OWN_SETTINGS.has('true_false'), false);
  assert.equal(OWN_SETTINGS.has('pin'), true);
  assert.equal(OWN_SETTINGS.has('order'), true);
});

test('the NPS card makes a 0-10 scale, and a 0-10 scale shows as the NPS card', () => {
  const nps = withCard(newQuestion('quiz'), 'nps');
  assert.equal(nps.type, 'scale');
  assert.equal((nps as Extract<Question, { type: 'scale' }>).scale, '0-10');
  assert.equal(cardOf(nps), 'nps');
  const back = withCard(nps, 'scale');
  assert.equal((back as Extract<Question, { type: 'scale' }>).scale, '1-5');
  assert.equal(cardOf(back), 'scale');
});

test('picking a card keeps the question text', () => {
  const q = { ...newQuestion('quiz'), question: 'Vous recommanderiez ?' } as Question;
  assert.equal((withCard(q, 'nps') as { question: string }).question, 'Vous recommanderiez ?');
});

test('slide layouts are cards of the content type; a big media slide with a video shows as the video card', () => {
  const list = withCard(newQuestion('content'), 'list_slide');
  assert.equal(list.type, 'content');
  assert.equal(cardOf(list), 'list_slide');
  assert.equal(cardOf(withCard(list, 'content')), 'content');
  const big = withCard(newQuestion('content'), 'image_slide');
  assert.equal(cardOf(big), 'image_slide');
  const video = { ...big, media: { type: 'video', url: '/uploads/a.mp4', place: 'auto', start: 0 } } as Question;
  assert.equal(cardOf(video), 'video_slide');
});

test('the open question card is a brainstorm without votes; the brainstorm card brings the vote back', () => {
  const open = withCard(newQuestion('quiz'), 'open_opinion');
  assert.equal(open.type, 'brainstorm');
  assert.equal(cardOf(open), 'open_opinion');
  const back = withCard(open, 'brainstorm');
  assert.ok(back.type === 'brainstorm' && back.votes > 0);
  assert.equal(cardOf(back), 'brainstorm');
});

test('the opinion pin card is a pin flagged opinion; the pin card is scored again', () => {
  const op = withCard(newQuestion('quiz'), 'pin_opinion');
  assert.ok(op.type === 'pin' && op.opinion === true);
  assert.equal(cardOf(op), 'pin_opinion');
  const back = withCard(op, 'pin');
  assert.ok(back.type === 'pin' && !back.opinion);
  assert.equal(cardOf(back), 'pin');
});

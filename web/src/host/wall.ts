/** The wall's width over its height by default; a screen with less room under its title asks for a wider one. */
export const WALL_RATIO = 2.6;

/** Widest a note gets, in % of the wall's width: one idea alone must not fill the TV. */
const MAX_SIZE = 26;
/** Share of its grid cell a note covers; the rest is the gap and the room for the shift. */
const FILL = 0.84;
/** How far a note strays from the middle of its cell, in cells (kept under the gap so notes never touch). */
const SHIFT = 0.12;
const MAX_TILT = 4;

const hash = (i: number) => Math.imul(i + 1, 2654435761) >>> 0;
/** 0..1, always the same for an index: the wall must not rearrange itself on every update. */
const unit = (i: number, salt: number) => (hash(i * 7 + salt) % 1000) / 1000;

/** Degrees a note leans, from -4 to 4, fixed per index. */
export const noteTilt = (i: number): number => Math.round((unit(i, 3) * 2 - 1) * MAX_TILT * 10) / 10;

export type WallNote = { left: number; top: number; tilt: number; tone: number };
/** `size` = a note's side in % of the wall's width; `left` in % of its width and `top` in % of its height. */
export type Wall = { size: number; notes: WallNote[] };

/** Where `count` square notes go: a centred grid as big as it can be, each shifted and tilted a little. */
export function layoutWall(count: number, ratio = WALL_RATIO): Wall {
  if (count <= 0) return { size: 0, notes: [] };
  let best = { cols: 1, cell: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const cell = Math.min(100 / cols, 100 / ratio / rows);
    if (cell > best.cell) best = { cols, cell };
  }
  const { cols, cell } = best;
  const rows = Math.ceil(count / cols);
  const size = Math.min(cell * FILL, MAX_SIZE);
  const rowH = cell * ratio;
  const noteH = size * ratio;
  const originY = (100 - rows * rowH) / 2;
  const notes: WallNote[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? count - row * cols : cols;
    const originX = (100 - inRow * cell) / 2;
    const col = i - row * cols;
    notes.push({
      left: originX + col * cell + (cell - size) / 2 + (unit(i, 1) - 0.5) * cell * SHIFT,
      top: originY + row * rowH + (rowH - noteH) / 2 + (unit(i, 2) - 0.5) * rowH * SHIFT,
      tilt: noteTilt(i),
      tone: (i * 3 + row) % 4,
    });
  }
  return { size, notes };
}

/** Text size per level (1 big … 4 small), in % of the note width; the CSS reads the same table. */
export const NOTE_FONT_CW = [0, 20, 15, 12, 10] as const;
/** Average width of a letter, in font sizes, for a bold display face (a little generous). */
const GLYPH = 0.6;
/** The room a word has inside a note, in % of its width (padding on both sides taken out). */
const WORD_ROOM_CW = 88;

/** Text level 1 (big) to 4 (small): by length, then smaller until the longest word fits without being cut. */
export function noteLevel(text: string): 1 | 2 | 3 | 4 {
  let level = text.length <= 12 ? 1 : text.length <= 26 ? 2 : text.length <= 42 ? 3 : 4;
  const longest = Math.max(1, ...text.split(/\s+/).map((w) => Array.from(w).length));
  while (level < 4 && longest * GLYPH * NOTE_FONT_CW[level]! > WORD_ROOM_CW) level += 1;
  return level as 1 | 2 | 3 | 4;
}

/** Rows of vote dots a note shows (they sit at the bottom, so the text keeps clear of them). */
export function dotRows(votes: number, shown = 12, perRow = 6): number {
  if (votes <= 0) return 0;
  // beyond `shown`, a "+N" count joins the dots
  return Math.ceil((Math.min(votes, shown) + (votes > shown ? 1 : 0)) / perRow);
}

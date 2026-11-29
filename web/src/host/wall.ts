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

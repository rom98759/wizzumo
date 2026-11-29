/** The TV screens are laid out for 1280×720 and checked there. */
export const TV_DESIGN = { w: 1280, h: 720 } as const;

/**
 * How much a bigger screen enlarges the whole TV (texts, tiles, QR code, spacing alike), so a 4K TV shows
 * the same picture as a 720p one instead of small text lost in the middle. Never below 1: a small window
 * keeps its own responsive layout.
 */
export function tvZoom(width: number, height: number): number {
  const z = Math.min(width / TV_DESIGN.w, height / TV_DESIGN.h);
  return z <= 1 ? 1 : Math.floor(z * 100) / 100;
}

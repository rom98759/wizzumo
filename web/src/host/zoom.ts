/** The TV screens are laid out for 1280×720 and checked there. */
export const TV_DESIGN = { w: 1280, h: 720 } as const;

/** Below this the window is phone-sized: shrinking the TV picture that far would make it unreadable. */
const MIN_ZOOM = 0.5;

/**
 * How much the whole TV (texts, tiles, QR code, spacing alike) is scaled so it shows the 1280×720 picture
 * it was checked at: bigger on a 4K TV, smaller in a laptop window, where the screens would otherwise
 * squeeze and the question slide under the answers. A phone-sized window keeps its own responsive layout.
 */
export function tvZoom(width: number, height: number): number {
  const z = Math.floor(Math.min(width / TV_DESIGN.w, height / TV_DESIGN.h) * 100) / 100;
  return z < MIN_ZOOM ? 1 : z;
}

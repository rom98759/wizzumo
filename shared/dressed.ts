/**
 * A dressed-up character: an animal or monster with optional hat, face accessory and neck accessory. It
 * travels in the same `avatar` field as an emoji or a drawing, as `@` + base + hat + face + neck + disc,
 * dot-separated (`-` for nothing), e.g. `@panda.crown.-.bow.p`. `p` puts the player's colour in a disc
 * behind the head.
 *
 * Every part is its own SVG (`/avatars/<kind>-<id>.svg`), all drawn on the same canvas with the same face
 * template (eyes, muzzle and top of the head are at the same place on every animal), so any combination
 * is just the images stacked: nothing to measure or place.
 */
export const ANIMALS = ['bear', 'cat', 'dog', 'rabbit', 'fox', 'panda', 'pig', 'penguin'] as const;
export const MONSTERS = ['slime', 'ghost', 'robot', 'imp'] as const;
export const HATS = ['party', 'top', 'crown', 'cap', 'beanie', 'chef', 'cowboy', 'flower', 'phones'] as const;
export const FACES = ['glasses', 'shades', 'mustache', 'clown'] as const;
export const NECKS = ['bow', 'scarf'] as const;
export const BASES = [...ANIMALS, ...MONSTERS] as const;

export type Dressed = { base: string; hat: string | null; face: string | null; neck: string | null; disc: boolean };

const NONE = '-';
const has = (list: readonly string[], v: string) => list.includes(v);
/** null = nothing, undefined = not a known part */
const optional = (list: readonly string[], v: string | undefined): string | null | undefined =>
  v === NONE ? null : v !== undefined && has(list, v) ? v : undefined;

export function parseDressed(s: unknown): Dressed | null {
  if (typeof s !== 'string' || s.length > 60 || s[0] !== '@') return null;
  const [base, hat, face, neck, disc, ...rest] = s.slice(1).split('.');
  if (rest.length || base === undefined || !has(BASES, base)) return null;
  const h = optional(HATS, hat);
  const f = optional(FACES, face);
  const n = optional(NECKS, neck);
  if (h === undefined || f === undefined || n === undefined || (disc !== 'p' && disc !== NONE)) return null;
  return { base, hat: h, face: f, neck: n, disc: disc === 'p' };
}

export const isDressed = (s: unknown): boolean => parseDressed(s) !== null;

export const encodeDressed = (d: Dressed): string => `@${d.base}.${d.hat ?? NONE}.${d.face ?? NONE}.${d.neck ?? NONE}.${d.disc ? 'p' : NONE}`;

const EMOJI: Record<string, string> = {
  bear: '🐻', cat: '🐱', dog: '🐶', rabbit: '🐰', fox: '🦊', panda: '🐼', pig: '🐷', penguin: '🐧', slime: '🟢', ghost: '👻', robot: '🤖', imp: '😈',
};
/** The character's nearest emoji, for plain-text lists (history, team members). */
export const dressedEmoji = (d: Dressed): string => EMOJI[d.base] ?? '🙂';

/** A random look: always an animal or monster, each accessory present about two times out of three. */
export function randomDressed(random: () => number = Math.random): Dressed {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const maybe = (list: readonly string[], odds: number): string | null => (random() < odds ? pick(list) : null);
  return { base: pick(BASES), hat: maybe(HATS, 0.7), face: maybe(FACES, 0.4), neck: maybe(NECKS, 0.3), disc: random() < 0.6 };
}

/** Image paths of a look, back to front. */
export function dressedLayers(d: Dressed): string[] {
  const out = [`/avatars/base-${d.base}.svg`];
  if (d.neck) out.push(`/avatars/neck-${d.neck}.svg`);
  if (d.face) out.push(`/avatars/face-${d.face}.svg`);
  if (d.hat) out.push(`/avatars/hat-${d.hat}.svg`);
  return out;
}

/** The picture of a single part (a base on its own, or an accessory on a bare bear for the picker). */
export const partSrc = (kind: 'base' | 'hat' | 'face' | 'neck', id: string): string => `/avatars/${kind}-${id}.svg`;

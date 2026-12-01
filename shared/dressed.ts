/**
 * A dressed-up avatar: an animal or monster with optional glasses, a hat and an object. It travels in the
 * same `avatar` field as an emoji or a drawing, as `@` + base + hat + eyes + item + disc, dot-separated
 * (`-` for nothing), e.g. `@1f43c.1f451.-.1f339.p`. `p` puts the player's colour in a disc behind the face.
 *
 * Parts are fixed images (`/avatars/emoji_u<id>.svg`), so every device draws the same thing. The layout is
 * pure arithmetic on each image's measured visible box: a hat sits on its head and never rises out of the
 * frame or falls over the eyes, whatever the combination.
 */
export const ANIMALS = ['1f98a', '1f431', '1f438', '1f436', '1f43c', '1f981', '1f435', '1f42f', '1f428', '1f437', '1f42e', '1f430', '1f43b', '1f989', '1f439', '1f42d', '1f43a'] as const;
export const MONSTERS = ['1f47e', '1f479', '1f47b', '1f47d', '1f916', '1f383', '1f432', '1f608'] as const;
export const HATS = ['1f3a9', '1f451', '1f9e2', '1f393', '1f452', '1f344', '1f380', '1f338'] as const;
export const EYES = ['1f576', '1f453'] as const;
export const ITEMS = ['1f388', '1f355', '1f3b8', '26bd', '1f339', '1f366', '1fa84', '1f369', '1f381', '1f9f8'] as const;
export const BASES = [...ANIMALS, ...MONSTERS] as const;

export type Dressed = { base: string; hat: string | null; eyes: string | null; item: string | null; disc: boolean };

const NONE = '-';
const has = (list: readonly string[], v: string) => list.includes(v);
const optional = (list: readonly string[], v: string | undefined): string | null | undefined =>
  v === NONE ? null : v !== undefined && has(list, v) ? v : undefined;

export function parseDressed(s: unknown): Dressed | null {
  if (typeof s !== 'string' || s.length > 40 || s[0] !== '@') return null;
  const [base, hat, eyes, item, disc, ...rest] = s.slice(1).split('.');
  if (rest.length || base === undefined || !has(BASES, base)) return null;
  const h = optional(HATS, hat);
  const e = optional(EYES, eyes);
  const i = optional(ITEMS, item);
  if (h === undefined || e === undefined || i === undefined || (disc !== 'p' && disc !== NONE)) return null;
  return { base, hat: h, eyes: e, item: i, disc: disc === 'p' };
}

export const isDressed = (s: unknown): boolean => parseDressed(s) !== null;

export const encodeDressed = (d: Dressed): string => `@${d.base}.${d.hat ?? NONE}.${d.eyes ?? NONE}.${d.item ?? NONE}.${d.disc ? 'p' : NONE}`;

/** The animal's own emoji, for plain-text lists (history, team members). */
export const dressedEmoji = (d: Dressed): string => String.fromCodePoint(parseInt(d.base, 16));

/** A random look: always an animal or monster, and each accessory is there about two times out of three. */
export function randomDressed(random: () => number = Math.random): Dressed {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const maybe = (list: readonly string[]): string | null => (random() < 0.67 ? pick(list) : null);
  return { base: pick(BASES), hat: maybe(HATS), eyes: random() < 0.35 ? pick(EYES) : null, item: maybe(ITEMS), disc: random() < 0.6 };
}

type Box = readonly [l: number, t: number, r: number, b: number];
/** Visible bounds of each accessory image as a share of its square, measured from the pixels (a base always fills its frame). */
const BOX: Record<string, Box> = {
  '1f338': [0.031, 0.039, 0.965, 0.957],
  '1f339': [0.172, 0.02, 0.836, 0.969],
  '1f344': [0.047, 0.031, 0.945, 0.961],
  '1f355': [0.109, 0.027, 0.859, 0.973],
  '1f366': [0.254, 0.027, 0.766, 0.969],
  '1f369': [0.031, 0.031, 0.965, 0.965],
  '1f380': [0.023, 0.098, 0.965, 0.941],
  '1f381': [0.063, 0.027, 0.938, 0.965],
  '1f388': [0.191, 0.027, 0.844, 0.969],
  '1f393': [0.031, 0.105, 0.965, 0.953],
  '1f3a9': [0.031, 0.125, 0.965, 0.902],
  '1f3b8': [0.031, 0.027, 0.965, 0.965],
  '1f451': [0.023, 0.063, 0.969, 0.949],
  '1f452': [0.047, 0.184, 0.965, 0.906],
  '1f453': [0.031, 0.344, 0.965, 0.652],
  '1f576': [0.031, 0.344, 0.965, 0.652],
  '1f9e2': [0.031, 0.152, 0.965, 0.844],
  '1f9f8': [0.098, 0.031, 0.898, 0.965],
  '1fa84': [0.035, 0.031, 0.965, 0.969],
  '26bd': [0.027, 0.031, 0.965, 0.965],
};

type Anchor = { hat: readonly [x: number, bottom: number, width: number]; eyes: readonly [x: number, y: number, width: number] };
/** Where a head takes a hat (centre, bottom edge, width) and where its eyes are, in head units. */
const ANCHOR: Record<string, Anchor> = {
  '1f98a': { hat: [0.49, 0.22, 0.5], eyes: [0.49, 0.55, 0.5] },
  '1f431': { hat: [0.48, 0.27, 0.5], eyes: [0.47, 0.5, 0.5] },
  '1f438': { hat: [0.5, 0.2, 0.5], eyes: [0.47, 0.33, 0.7] },
  '1f436': { hat: [0.48, 0.2, 0.5], eyes: [0.46, 0.59, 0.5] },
  '1f43c': { hat: [0.5, 0.18, 0.5], eyes: [0.45, 0.52, 0.55] },
  '1f981': { hat: [0.49, 0.16, 0.5], eyes: [0.48, 0.43, 0.48] },
  '1f435': { hat: [0.51, 0.2, 0.5], eyes: [0.52, 0.53, 0.5] },
  '1f42f': { hat: [0.5, 0.14, 0.5], eyes: [0.48, 0.47, 0.55] },
  '1f428': { hat: [0.48, 0.16, 0.5], eyes: [0.47, 0.47, 0.6] },
  '1f437': { hat: [0.48, 0.2, 0.5], eyes: [0.47, 0.53, 0.55] },
  '1f42e': { hat: [0.46, 0.18, 0.5], eyes: [0.45, 0.45, 0.55] },
  '1f430': { hat: [0.5, 0.42, 0.42], eyes: [0.5, 0.53, 0.5] },
  '1f43b': { hat: [0.5, 0.15, 0.5], eyes: [0.51, 0.44, 0.55] },
  '1f989': { hat: [0.48, 0.18, 0.45], eyes: [0.48, 0.33, 0.5] },
  '1f439': { hat: [0.5, 0.3, 0.5], eyes: [0.5, 0.55, 0.5] },
  '1f42d': { hat: [0.5, 0.25, 0.5], eyes: [0.5, 0.55, 0.5] },
  '1f43a': { hat: [0.5, 0.2, 0.5], eyes: [0.5, 0.5, 0.5] },
  '1f47e': { hat: [0.5, 0.26, 0.5], eyes: [0.5, 0.36, 0.6] },
  '1f479': { hat: [0.48, 0.12, 0.5], eyes: [0.46, 0.48, 0.5] },
  '1f47b': { hat: [0.48, 0.1, 0.5], eyes: [0.45, 0.36, 0.55] },
  '1f47d': { hat: [0.49, 0.1, 0.5], eyes: [0.49, 0.49, 0.7] },
  '1f916': { hat: [0.47, 0.3, 0.5], eyes: [0.47, 0.49, 0.6] },
  '1f383': { hat: [0.5, 0.2, 0.5], eyes: [0.5, 0.43, 0.6] },
  '1f432': { hat: [0.5, 0.2, 0.5], eyes: [0.5, 0.4, 0.55] },
  '1f608': { hat: [0.5, 0.22, 0.5], eyes: [0.5, 0.55, 0.6] },
};

/** How far a hat sinks onto the head, as a share of its own height (a mushroom's stem goes in, a bow sits in the fur). */
const SINK: Record<string, number> = { '1f3a9': 0.08, '1f451': 0.12, '1f9e2': 0.18, '1f393': 0.12, '1f452': 0.18, '1f344': 0.42, '1f380': 0.32, '1f338': 0.34 };
/** The highest a hat may reach, in head units above the head's top edge (the frame keeps 27% of room above the head). */
export const HAT_CEILING = -0.36;
/** A hat never comes lower than this above the eye line. */
export const EYE_CLEAR = 0.12;
const HAT_SCALE = 1.15;

/** One image to draw, in percent of the head box: left/top of its corner and its width. */
export type Layer = { cp: string; left: number; top: number; width: number; rotate: number };

/** Puts an image so its visible box lands on the target (`bottom` = its lower edge sits at `y`, otherwise it is centred on `y`). */
function place(cp: string, cx: number, w: number, y: number, mode: 'bottom' | 'centre', rotate: number, limits?: { sink: number; ceiling: number; floor: number }): Layer {
  const [l, t, r, b] = BOX[cp]!;
  let size = w / (r - l);
  let at = y;
  if (limits) {
    // the hat is at most `ceiling` high both where it would naturally sit and where the eye line pushes it
    size = Math.min(size, (y - limits.ceiling) / ((b - t) * (1 - limits.sink)), (limits.floor - limits.ceiling) / (b - t));
    at = Math.min(y + limits.sink * (b - t) * size, limits.floor);
  }
  const left = cx - ((l + r) / 2) * size;
  const top = mode === 'bottom' ? at - b * size : at - ((t + b) / 2) * size;
  return { cp, left: left * 100, top: top * 100, width: size * 100, rotate };
}

/** The layers of a dressed avatar from back to front, in percent of its head box. The base always fills the box. */
export function dressedLayers(d: Dressed): Layer[] {
  const a = ANCHOR[d.base]!;
  const out: Layer[] = [{ cp: d.base, left: 0, top: 0, width: 100, rotate: 0 }];
  if (d.eyes) out.push(place(d.eyes, a.eyes[0], a.eyes[2], a.eyes[1], 'centre', 0));
  if (d.hat) out.push(place(d.hat, a.hat[0], a.hat[2] * HAT_SCALE, a.hat[1], 'bottom', -8, { sink: SINK[d.hat]!, ceiling: HAT_CEILING, floor: a.eyes[1] - EYE_CLEAR }));
  if (d.item) out.push(place(d.item, 0.97, 0.4, 1.04, 'bottom', 10));
  return out;
}

/** The visible box of a layer in head units, for checks. */
export function layerBox(layer: Layer): { left: number; top: number; right: number; bottom: number } {
  const [l, t, r, b] = BOX[layer.cp]!;
  const size = layer.width / 100;
  const left = layer.left / 100;
  const top = layer.top / 100;
  return { left: left + l * size, top: top + t * size, right: left + r * size, bottom: top + b * size };
}

export const dressedSrc = (cp: string): string => `/avatars/emoji_u${cp}.svg`;

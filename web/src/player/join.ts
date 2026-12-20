import { AVATARS, PLAYER_COLORS } from '../../../shared/avatars.ts';
import { isDoodle } from '../../../shared/doodle.ts';
import { encodeDressed, isDressed, randomDressed } from '../../../shared/dressed.ts';
import { t } from '../i18n/fr.ts';

export const CODE_LENGTH = 6;
export const NAME_MAX = 20;

export { AVATARS, PLAYER_COLORS };

const segmenter = new Intl.Segmenter();
const length = (s: string) => Array.from(segmenter.segment(s)).length;

export const normalizeCode = (input: string): string => input.replace(/\D/g, '').slice(0, CODE_LENGTH);

export function validateJoin({ code, name }: { code: string; name: string }): { code?: string; name?: string } {
  const errors: { code?: string; name?: string } = {};
  if (normalizeCode(code).length !== CODE_LENGTH) errors.code = t.join.errors.codeFormat;
  const clean = name.trim();
  if (!clean) errors.name = t.join.errors.nameEmpty;
  else if (length(clean) > NAME_MAX) errors.name = t.join.errors.nameLong;
  return errors;
}

export function joinErrorField(error: string): { field: 'code' | 'name' | 'form'; message: string } {
  const e = t.join.errors;
  switch (error) {
    case 'code':
      return { field: 'code', message: e.unknownCode };
    case 'rate':
      return { field: 'code', message: e.rate };
    case 'name':
      return { field: 'name', message: e.nameEmpty };
    case 'started':
      return { field: 'form', message: e.started };
    case 'full':
      return { field: 'form', message: e.full };
    case 'refused':
      return { field: 'form', message: e.refused };
    case 'timeout':
      return { field: 'form', message: e.timeout };
    default:
      return { field: 'form', message: e.generic };
  }
}

const LAST_KEY = 'kl:last';
// a game lasts well under this; past it the code is most likely someone else's game or gone
const LAST_TTL_MS = 6 * 3600_000;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The game this phone joined last, so a wrong tap that lands on the home page can get back in. */
export const rememberGame = (store: Store, code: string, now: number): void => store.setItem(LAST_KEY, JSON.stringify({ code, at: now }));
export const forgetGame = (store: Store): void => store.removeItem(LAST_KEY);

export function recentGame(store: Store, now: number): string | null {
  try {
    const v: unknown = JSON.parse(store.getItem(LAST_KEY) ?? 'null');
    if (!v || typeof v !== 'object') return null;
    const { code, at } = v as { code?: unknown; at?: unknown };
    return typeof code === 'string' && /^\d{6}$/.test(code) && typeof at === 'number' && now - at < LAST_TTL_MS ? code : null;
  } catch {
    return null;
  }
}

/** A random id kept by this browser, so a phone the animator turned away cannot ask again under another name. */
export function deviceId(store: Store, make: () => string): string {
  const saved = store.getItem('kl:device');
  if (saved && /^[\w-]{8,64}$/.test(saved)) return saved;
  const id = make();
  store.setItem('kl:device', id);
  return id;
}

export const randomOf = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** The look a player used last time (if still valid), otherwise a random one. */
export function startingProfile(saved: { avatar?: string | null; color?: string | null }): { avatar: string; color: string } {
  const keep = saved.avatar && (isDressed(saved.avatar) || isDoodle(saved.avatar) || (AVATARS as readonly string[]).includes(saved.avatar));
  const avatar = keep && saved.avatar ? saved.avatar : encodeDressed(randomDressed());
  const color = saved.color && (PLAYER_COLORS as readonly string[]).includes(saved.color) ? saved.color : randomOf(PLAYER_COLORS);
  return { avatar, color };
}

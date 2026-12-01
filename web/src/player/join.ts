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
    case 'timeout':
      return { field: 'form', message: e.timeout };
    default:
      return { field: 'form', message: e.generic };
  }
}

export const randomOf = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** The look a player used last time (if still valid), otherwise a random one. */
export function startingProfile(saved: { avatar?: string | null; color?: string | null }): { avatar: string; color: string } {
  const keep = saved.avatar && (isDressed(saved.avatar) || isDoodle(saved.avatar) || (AVATARS as readonly string[]).includes(saved.avatar));
  const avatar = keep && saved.avatar ? saved.avatar : encodeDressed(randomDressed());
  const color = saved.color && (PLAYER_COLORS as readonly string[]).includes(saved.color) ? saved.color : randomOf(PLAYER_COLORS);
  return { avatar, color };
}

import { t } from '../i18n/fr.ts';

export const CODE_LENGTH = 6;
export const NAME_MAX = 20;

export const AVATARS = ['🦊', '🐱', '🐸', '🐶', '🐼', '🦁', '🐙', '🐵', '🐯', '🐨', '🐷', '🐮', '🐰', '🐻', '🐧', '🦄', '🐢', '🦉'] as const;
/** Player identity colours (data, not UI chrome): the answer hues in hex, as the server stores them. */
export const PLAYER_COLORS = ['#d9472b', '#0f7a80', '#d99a1f', '#8a3a6e', '#3f6fb5', '#4f8a3c', '#b8562f', '#6b5fa8'] as const;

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

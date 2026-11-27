import type { Answer, OpenQuestion } from '../quiz.ts';
import { normalizeText } from '../text.ts';
import { LIMITS, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const value: OpenQuestion = {
    type: 'open',
    ...readBase(r),
    accepted: r.textList('accepted', {
      min: 1,
      max: LIMITS.openAccepted,
      maxLen: LIMITS.openAnswer,
      label: 'réponses acceptées',
    }),
  };
  return { value, issues };
}

export function accuracy(q: OpenQuestion, a: Answer): number {
  if (!('text' in a) || typeof a.text !== 'string') return 0;
  const given = normalizeText(a.text);
  if (!given) return 0;
  return q.accepted.some((acc) => normalizeText(acc) === given) ? 1 : 0;
}

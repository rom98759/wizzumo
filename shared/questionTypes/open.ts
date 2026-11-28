import type { Answer, OpenQuestion } from '../quiz.ts';
import { answerMatches } from '../text.ts';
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
  return q.accepted.some((acc) => answerMatches(a.text as string, acc)) ? 1 : 0;
}

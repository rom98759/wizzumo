import type { OpenQuestion } from '../quiz.ts';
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

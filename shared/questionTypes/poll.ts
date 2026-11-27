import type { PollQuestion } from '../quiz.ts';
import { LIMITS, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const value: PollQuestion = {
    type: 'poll',
    ...readBase(r),
    options: r.textList('options', { min: 2, max: 6, maxLen: LIMITS.option, label: 'réponses' }),
    allowMultiple: r.bool('allowMultiple', false),
  };
  return { value, issues };
}

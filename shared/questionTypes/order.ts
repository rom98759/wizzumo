import type { OrderQuestion } from '../quiz.ts';
import { LIMITS, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const value: OrderQuestion = {
    type: 'order',
    ...readBase(r),
    items: r.textList('items', { min: 3, max: 6, maxLen: LIMITS.option, label: 'éléments à classer' }),
  };
  return { value, issues };
}

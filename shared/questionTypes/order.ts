import type { Answer, OrderQuestion } from '../quiz.ts';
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

export function accuracy(q: OrderQuestion, a: Answer): number {
  if (!('order' in a) || !Array.isArray(a.order) || a.order.length !== q.items.length) return 0;
  return a.order.every((itemIndex, position) => itemIndex === position) ? 1 : 0;
}

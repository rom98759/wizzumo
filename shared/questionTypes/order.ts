import type { Answer, OrderQuestion } from '../quiz.ts';
import { LIMITS, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const value: OrderQuestion = {
    type: 'order',
    ...readBase(r),
    items: r.textList('items', { min: 3, max: 6, maxLen: LIMITS.option, label: 'éléments à classer' }),
    partial: r.bool('partial', false),
  };
  return { value, issues };
}

export function accuracy(q: OrderQuestion, a: Answer): number {
  if (!('order' in a) || !Array.isArray(a.order) || a.order.length !== q.items.length) return 0;
  const placed = a.order.filter((itemIndex, position) => itemIndex === position).length;
  if (placed === q.items.length) return 1;
  return q.partial ? placed / q.items.length : 0;
}

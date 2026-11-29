import type { WordCloudQuestion } from '../quiz.ts';
import { readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const value: WordCloudQuestion = {
    type: 'word_cloud',
    ...readBase(r),
    maxWords: r.number('maxWords', { def: 3, integer: true, min: 1, max: 3 }) as 1 | 2 | 3,
  };
  return { value, issues };
}

import type { TrueFalseQuestion } from '../quiz.ts';
import { readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const base = readBase(r);
  if (raw.correct !== 0 && raw.correct !== 1) {
    r.fail('correct', 'Choisis si la bonne réponse est Vrai ou Faux.');
  }
  const value: TrueFalseQuestion = { type: 'true_false', ...base, correct: raw.correct === 1 ? 1 : 0 };
  return { value, issues };
}

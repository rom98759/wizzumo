import type { ChoiceQuestion } from '../quiz.ts';
import { LIMITS, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

/** Reads a list of unique answer indices within [0, optionCount). */
export function readIndices(raw: unknown, optionCount: number, path: string, issues: ValidationIssue[]): number[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    issues.push({ path, message: 'Il faut au moins une bonne réponse.' });
    return [];
  }
  const ok = raw.every((i) => Number.isInteger(i) && i >= 0 && i < optionCount);
  if (!ok || new Set(raw).size !== raw.length) {
    issues.push({ path, message: 'Bonne réponse invalide : elle doit désigner une des réponses proposées.' });
    return [];
  }
  return raw as number[];
}

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const base = readBase(r);
  const options = r.textList('options', { min: 2, max: 6, maxLen: LIMITS.option, label: 'réponses' });
  const correct = readIndices(raw.correct, options.length, r.at('correct'), issues);
  const value: ChoiceQuestion = {
    type: 'quiz',
    ...base,
    options,
    correct,
    shuffleAnswers: r.bool('shuffleAnswers', false),
  };
  return { value, issues };
}

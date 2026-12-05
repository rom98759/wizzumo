import type { BrainstormQuestion } from '../quiz.ts';
import { LIMITS, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const value: BrainstormQuestion = {
    type: 'brainstorm',
    ...readBase(r),
    maxIdeas: r.number('maxIdeas', { def: 3, integer: true, min: 1, max: 3 }) as 1 | 2 | 3,
    // 0 = no vote round: an open question, the answers go straight to the wall
    votes: r.number('votes', { def: 3, integer: true, min: 0, max: 5 }),
    voteTime: r.number('voteTime', { def: 30, integer: true, min: LIMITS.voteTime[0], max: LIMITS.voteTime[1] }),
  };
  return { value, issues };
}

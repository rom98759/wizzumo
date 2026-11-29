import type { Question, QuestionType } from '../quiz.ts';
import type { Raw, ValidationIssue } from './fields.ts';
import * as choice from './choice.ts';
import * as trueFalse from './trueFalse.ts';
import * as poll from './poll.ts';
import * as content from './content.ts';
import * as slider from './slider.ts';
import * as open from './open.ts';
import * as order from './order.ts';
import * as wordCloud from './wordCloud.ts';
import * as scale from './scale.ts';
import * as pin from './pin.ts';
import * as brainstorm from './brainstorm.ts';

type Validator = (raw: Raw, path: string) => { value: Question; issues: ValidationIssue[] };

export const VALIDATORS: Record<QuestionType, Validator> = {
  quiz: choice.validate,
  true_false: trueFalse.validate,
  poll: poll.validate,
  content: content.validate,
  slider: slider.validate,
  open: open.validate,
  order: order.validate,
  word_cloud: wordCloud.validate,
  scale: scale.validate,
  pin: pin.validate,
  brainstorm: brainstorm.validate,
};

export function isQuestionType(v: unknown): v is QuestionType {
  return typeof v === 'string' && Object.hasOwn(VALIDATORS, v);
}

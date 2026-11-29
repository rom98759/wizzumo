import type { MediaPlace, MediaType } from './media.ts';
import type { ThemeId } from './themes.ts';

/** start: seconds into a video or audio clip where playback begins (0 for images). */
export type Media = { type: MediaType; url: string; place: MediaPlace; start: number } | null;

type Base = {
  question: string;
  media: Media;
  /** seconds */
  timeLimit: number;
  /** seconds the question is shown before answers open */
  readTime: number;
  points: 0 | 1 | 2;
};

export type ChoiceQuestion = Base & { type: 'quiz'; options: string[]; correct: number[]; shuffleAnswers: boolean };
/** correct: 0 = Vrai, 1 = Faux */
export type TrueFalseQuestion = Base & { type: 'true_false'; correct: 0 | 1 };
export type PollQuestion = Base & { type: 'poll'; options: string[]; allowMultiple: boolean };
export type ContentSlide = { type: 'content'; title: string; body: string; media: Media };
export type SliderQuestion = Base & {
  type: 'slider';
  min: number;
  max: number;
  step: number;
  correct: number;
  margin: number;
  unit: string;
};
export type OpenQuestion = Base & { type: 'open'; accepted: string[] };
/** items are stored in the correct order */
export type OrderQuestion = Base & { type: 'order'; items: string[] };

export type Question =
  | ChoiceQuestion
  | TrueFalseQuestion
  | PollQuestion
  | ContentSlide
  | SliderQuestion
  | OpenQuestion
  | OrderQuestion;
export type QuestionType = Question['type'];
export type ScoredQuestion = Exclude<Question, ContentSlide>;

export type Quiz = {
  id: string;
  title: string;
  theme: ThemeId;
  shuffleQuestions: boolean;
  questions: Question[];
};

export type Answer = { choices: number[] } | { value: number } | { text: string } | { order: number[] };

export const TRUE_FALSE_OPTIONS = ['Vrai', 'Faux'] as const;

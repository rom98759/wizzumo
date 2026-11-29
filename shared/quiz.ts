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
/** no right answer: every player sends up to `maxWords` words, the TV draws them as a cloud */
export type WordCloudQuestion = Base & { type: 'word_cloud'; maxWords: 1 | 2 | 3 };
export type Scale = '1-5' | '0-10';
/** no right answer: every player gives a value on the scale; `low`/`high` = optional words at both ends ; 0-10 = NPS */
export type ScaleQuestion = Base & { type: 'scale'; scale: Scale; low: string; high: string };
/** items are stored in the correct order */
export type OrderQuestion = Base & { type: 'order'; items: string[] };

export type Question =
  | ChoiceQuestion
  | TrueFalseQuestion
  | PollQuestion
  | ContentSlide
  | SliderQuestion
  | OpenQuestion
  | OrderQuestion
  | WordCloudQuestion
  | ScaleQuestion;
export type QuestionType = Question['type'];
export type ScoredQuestion = Exclude<Question, ContentSlide>;

export type Quiz = {
  id: string;
  title: string;
  theme: ThemeId;
  shuffleQuestions: boolean;
  questions: Question[];
};

export type Answer = { choices: number[] } | { value: number } | { text: string } | { order: number[] } | { words: string[] };

/** Questions that ask for an opinion: no right answer, no points, no leaderboard after them. */
export const OPINION_TYPES = ['poll', 'word_cloud', 'scale'] as const;
export const isOpinionType = (type: string): type is (typeof OPINION_TYPES)[number] => (OPINION_TYPES as readonly string[]).includes(type);

export const TRUE_FALSE_OPTIONS = ['Vrai', 'Faux'] as const;

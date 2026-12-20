import type { ContentLayout } from './content.ts';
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
  /** with « mélanger » on, this slide keeps its number and the others are shuffled around it */
  keepPlace?: boolean;
};

export type ChoiceQuestion = Base & { type: 'quiz'; options: string[]; correct: number[]; shuffleAnswers: boolean };
/** correct: 0 = Vrai, 1 = Faux */
export type TrueFalseQuestion = Base & { type: 'true_false'; correct: 0 | 1 };
export type PollQuestion = Base & { type: 'poll'; options: string[]; allowMultiple: boolean };
/** `layout` absent = classic (see `content.ts`) */
export type ContentSlide = { type: 'content'; title: string; body: string; media: Media; layout?: ContentLayout; keepPlace?: boolean };
export type SliderQuestion = Base & {
  type: 'slider';
  min: number;
  max: number;
  step: number;
  correct: number;
  margin: number;
  unit: string;
  /** all or nothing within the margin; otherwise full points within it, then fewer down to 0 at twice the margin */
  strict: boolean;
};
export type OpenQuestion = Base & { type: 'open'; accepted: string[] };
/** no right answer: every player sends up to `maxWords` words, the TV draws them as a cloud */
export type WordCloudQuestion = Base & { type: 'word_cloud'; maxWords: 1 | 2 | 3 };
/**
 * no right answer, two rounds: every player sends up to `maxIdeas` ideas (`timeLimit` seconds), then spends
 * `votes` votes on other people's ideas (`voteTime` seconds); the ideas are ranked by votes
 */
export type BrainstormQuestion = Base & { type: 'brainstorm'; maxIdeas: 1 | 2 | 3; votes: number; voteTime: number };
export type MapId = 'france' | 'europe' | 'monde';
/** what the players pin on: a built-in map (distances in km) or a photo (`ratio` = width / height, distances in % of its width) */
export type PinBoard = { kind: 'map'; map: MapId } | { kind: 'image'; url: string; ratio: number };
/** place a pin: `target` in 0..1 of the board from its top left; full points within `radius` (km or %), `label` names the place */
/** `opinion`: no right answer and no points, every pin is shown (`target`, `radius`, `label` then unused) */
export type PinQuestion = Base & { type: 'pin'; board: PinBoard; target: { x: number; y: number }; radius: number; label: string; opinion?: boolean };
export type Scale = '1-5' | '0-10';
/** no right answer: every player gives a value on the scale; `low`/`high` = optional words at both ends ; 0-10 = NPS */
export type ScaleQuestion = Base & { type: 'scale'; scale: Scale; low: string; high: string };
/** items are stored in the correct order */
/** `partial`: a share of the points for each item in its place; otherwise all or nothing */
export type OrderQuestion = Base & { type: 'order'; items: string[]; partial: boolean };

export type Question =
  | ChoiceQuestion
  | TrueFalseQuestion
  | PollQuestion
  | ContentSlide
  | SliderQuestion
  | OpenQuestion
  | OrderQuestion
  | WordCloudQuestion
  | ScaleQuestion
  | PinQuestion
  | BrainstormQuestion;
export type QuestionType = Question['type'];
export type ScoredQuestion = Exclude<Question, ContentSlide>;

export type Quiz = {
  id: string;
  title: string;
  theme: ThemeId;
  /** the theme's dark palette in game (TV and phones); light by default */
  dark: boolean;
  questions: Question[];
};

export type Answer = { choices: number[] } | { value: number } | { text: string } | { order: number[] } | { words: string[] } | { x: number; y: number } | { ideas: string[] } | { votes: number[] };

/** Questions that ask for an opinion: no right answer, no points, no leaderboard after them. */
export const OPINION_TYPES = ['poll', 'word_cloud', 'scale', 'brainstorm'] as const;
export const isOpinionType = (type: string): type is (typeof OPINION_TYPES)[number] => (OPINION_TYPES as readonly string[]).includes(type);
/** An opinion question (no points, no ranking): an opinion type, or a pin asked as an opinion. Works on quiz data and on views. */
export const isOpinion = (q: { type: string; opinion?: boolean | undefined }): boolean => isOpinionType(q.type) || (q.type === 'pin' && q.opinion === true);

export const TRUE_FALSE_OPTIONS = ['Vrai', 'Faux'] as const;

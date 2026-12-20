import type { Question, QuestionType } from '../../../shared/quiz.ts';
import { changeType } from './editor.ts';
import type { ThemeId } from '../../../shared/themes.ts';

export const TYPE_ORDER: QuestionType[] = ['quiz', 'true_false', 'poll', 'slider', 'open', 'order', 'pin', 'word_cloud', 'brainstorm', 'scale', 'content'];

export type Tool = 'props' | 'themes' | 'issues' | 'help';
/** `tool: null` = the panel is closed and only the rail shows. */
export type Side = { tool: Tool | null; width: number };

export const SIDE_KEY = 'kl:editor:side';
const TOOLS: readonly Tool[] = ['props', 'themes', 'issues', 'help'];
const DEFAULT_SIDE: Side = { tool: 'props', width: 320 };

export function readSide(raw: string | null): Side {
  try {
    const v = JSON.parse(raw ?? 'null') as { tool?: unknown; width?: unknown } | null;
    const tool = v?.tool === null ? null : TOOLS.find((t) => t === v?.tool);
    if (v && tool !== undefined && typeof v.width === 'number' && Number.isFinite(v.width)) return { tool, width: v.width };
  } catch {
    // fall through
  }
  return { ...DEFAULT_SIDE };
}

export const PANEL_MIN = 280;
export const PANEL_MAX = 480;
export const OVERLAY_BELOW = 1100;

/** Keeps the slide the biggest thing on screen: the panel never takes more than 35 % of the window. */
export const clampWidth = (width: number, screen: number): number => Math.max(PANEL_MIN, Math.min(width, PANEL_MAX, Math.floor(screen * 0.35)));
export const overlays = (screen: number): boolean => screen < OVERLAY_BELOW;

/**
 * A card of the type grid: a slide type, sometimes with settings ready (an NPS card is a 0-10 scale).
 * Cards of one type each set the fields that tell them apart, so going from one to another is clean.
 */
export type CardId = QuestionType | 'nps' | 'open_opinion' | 'pin_opinion' | 'title_slide' | 'list_slide' | 'quote_slide' | 'image_slide' | 'video_slide';
/** `is` tells a variant card from the plain card of its type. */
export type TypeCard = { type: QuestionType; preset?: Record<string, unknown>; is?: (q: Question) => boolean };
const layoutIs = (layout: string) => (q: Question) => q.type === 'content' && q.layout === layout;
const bigMedia = (video: boolean) => (q: Question) => q.type === 'content' && q.layout === 'media' && (q.media?.type === 'video') === video;
export const CARDS: Record<CardId, TypeCard> = {
  quiz: { type: 'quiz' },
  true_false: { type: 'true_false' },
  open: { type: 'open' },
  slider: { type: 'slider' },
  pin: { type: 'pin', preset: { opinion: undefined } },
  pin_opinion: { type: 'pin', preset: { opinion: true }, is: (q) => q.type === 'pin' && q.opinion === true },
  order: { type: 'order' },
  poll: { type: 'poll' },
  scale: { type: 'scale', preset: { scale: '1-5' } },
  nps: { type: 'scale', preset: { scale: '0-10' }, is: (q) => q.type === 'scale' && q.scale === '0-10' },
  word_cloud: { type: 'word_cloud' },
  brainstorm: { type: 'brainstorm', preset: { votes: 3, maxIdeas: 3 } },
  open_opinion: { type: 'brainstorm', preset: { votes: 0, maxIdeas: 1 }, is: (q) => q.type === 'brainstorm' && q.votes === 0 },
  content: { type: 'content', preset: { layout: undefined } },
  title_slide: { type: 'content', preset: { layout: 'title' }, is: layoutIs('title') },
  list_slide: { type: 'content', preset: { layout: 'list' }, is: layoutIs('list') },
  quote_slide: { type: 'content', preset: { layout: 'quote' }, is: layoutIs('quote') },
  image_slide: { type: 'content', preset: { layout: 'media' }, is: bigMedia(false) },
  video_slide: { type: 'content', preset: { layout: 'media' }, is: bigMedia(true) },
};

export const TYPE_GROUPS: readonly { id: 'knowledge' | 'opinion' | 'content'; cards: readonly CardId[] }[] = [
  { id: 'knowledge', cards: ['quiz', 'true_false', 'open', 'slider', 'pin', 'order'] },
  { id: 'opinion', cards: ['poll', 'scale', 'nps', 'pin_opinion', 'word_cloud', 'open_opinion', 'brainstorm'] },
  { id: 'content', cards: ['content', 'title_slide', 'list_slide', 'quote_slide', 'image_slide', 'video_slide'] },
];
/** The cards in grid order, for the arrow keys. */
export const CARD_ORDER: readonly CardId[] = TYPE_GROUPS.flatMap((g) => g.cards);

/** The card a slide shows as: a variant card when one recognises it, else the plain card of its type. */
export function cardOf(q: Question): CardId {
  return CARD_ORDER.find((id) => CARDS[id].is?.(q)) ?? q.type;
}

/** The slide turned into `card`: its type changes (keeping what it can), then the card's settings apply. */
export function withCard(q: Question, card: CardId): Question {
  const c = CARDS[card];
  return { ...changeType(q, c.type), ...c.preset } as Question;
}

export const THEME_GROUPS: readonly { id: 'classic' | 'school' | 'party' | 'night'; themes: readonly ThemeId[] }[] = [
  { id: 'classic', themes: ['classique', 'pastel', 'stade', 'riso', 'sobre', 'copie'] },
  { id: 'school', themes: ['tableau', 'trousse'] },
  { id: 'party', themes: ['noel', 'anniversaire', 'surprise', 'nouvelan', 'halloween'] },
  { id: 'night', themes: ['disco', 'arcade', 'pixel'] },
];

/** Types with settings of their own: only these get a titled block in the properties panel. */
export const OWN_SETTINGS: ReadonlySet<QuestionType> = new Set<QuestionType>(['quiz', 'poll', 'slider', 'order', 'word_cloud', 'brainstorm', 'scale', 'pin']);

/** Index of the card the arrow keys lead to; the edges stop it, other keys leave it. */
export function gridMove(index: number, key: string, columns: number, count: number): number {
  const to = { ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - columns, ArrowDown: index + columns, Home: 0, End: count - 1 }[key];
  return to === undefined ? index : Math.max(0, Math.min(count - 1, to));
}

export const themeColumns = (width: number): 2 | 3 => (width >= 420 ? 3 : 2);

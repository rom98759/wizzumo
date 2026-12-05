import type { QuestionType } from '../../../shared/quiz.ts';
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

export const TYPE_GROUPS: readonly { id: 'knowledge' | 'opinion' | 'content'; types: readonly QuestionType[] }[] = [
  { id: 'knowledge', types: ['quiz', 'true_false', 'slider', 'open', 'order', 'pin'] },
  { id: 'opinion', types: ['poll', 'scale', 'word_cloud', 'brainstorm'] },
  { id: 'content', types: ['content'] },
];

export const THEME_GROUPS: readonly { id: 'classic' | 'school' | 'party' | 'night'; themes: readonly ThemeId[] }[] = [
  { id: 'classic', themes: ['neutre', 'entreprise', 'plateau', 'kermesse', 'copie', 'stickers'] },
  { id: 'school', themes: ['tableau', 'trousse'] },
  { id: 'party', themes: ['noel', 'anniversaire', 'nouvelan', 'halloween'] },
  { id: 'night', themes: ['boite', 'arcade'] },
];

/** Types with settings of their own: only these get a titled block in the properties panel. */
export const OWN_SETTINGS: ReadonlySet<QuestionType> = new Set<QuestionType>(['quiz', 'poll', 'slider', 'word_cloud', 'brainstorm', 'scale', 'pin']);

/** Index of the card the arrow keys lead to; the edges stop it, other keys leave it. */
export function gridMove(index: number, key: string, columns: number, count: number): number {
  const to = { ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - columns, ArrowDown: index + columns, Home: 0, End: count - 1 }[key];
  return to === undefined ? index : Math.max(0, Math.min(count - 1, to));
}

export const themeColumns = (width: number): 2 | 3 => (width >= 420 ? 3 : 2);

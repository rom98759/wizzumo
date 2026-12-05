import type { SlideShape } from '../../../shared/media.ts';
import { FIT, fitLevel } from '../ui/fit.ts';

/** Fit level from which a question or title counts as long next to a media. */
const LONG_FIT = 2;

type Slide =
  | { type: 'content'; title: string; body: string; layout?: string | undefined }
  | { type: 'quiz' | 'poll'; question: string; options: readonly string[] }
  | { type: 'true_false' | 'slider' | 'open' | 'order' | 'word_cloud' | 'scale' | 'pin' | 'brainstorm'; question: string };

/** What a slide shows besides its media, for the automatic placement (works on quiz data and on game views). */
export function slideShape(q: Slide): SlideShape {
  // a big-media slide shows only a caption next to its media, whatever text it still holds
  if (q.type === 'content') return { tiles: 0, longText: q.layout !== 'media' && (q.body.trim() !== '' || fitLevel(q.title, FIT.tvQuestion) >= LONG_FIT) };
  const tiles = q.type === 'quiz' || q.type === 'poll' ? q.options.length : q.type === 'true_false' ? 2 : 0;
  return { tiles, longText: fitLevel(q.question, FIT.tvQuestion) >= LONG_FIT };
}

import { CONTENT_LAYOUTS, type ContentLayout } from '../content.ts';
import type { ContentSlide } from '../quiz.ts';
import { LIMITS, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const value: ContentSlide = {
    type: 'content',
    title: r.text('title', { max: LIMITS.contentTitle }),
    body: r.text('body', { max: LIMITS.body }),
    media: r.media(),
    keepPlace: r.bool('keepPlace', false),
  };
  const layout = raw.layout ?? 'classic';
  if (!CONTENT_LAYOUTS.includes(layout as ContentLayout)) r.fail('layout', `Mise en page inconnue (${CONTENT_LAYOUTS.join(', ')}).`);
  else if (layout !== 'classic') value.layout = layout as ContentLayout;
  if (!value.title && !value.body && !value.media) {
    r.fail('title', 'Une diapo doit avoir au moins un titre, un texte ou une image.');
  }
  return { value, issues };
}

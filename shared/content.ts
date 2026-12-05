/**
 * How an information slide is laid out: `classic` = title, text, media; `title` = a big title and its subtitle;
 * `list` = the text as bullets, one per line; `quote` = the text as a quotation, the title as its author;
 * `media` = the picture or video takes the screen, the title as its caption.
 */
export const CONTENT_LAYOUTS = ['classic', 'title', 'list', 'quote', 'media'] as const;
export type ContentLayout = (typeof CONTENT_LAYOUTS)[number];

/** The points of a bulleted slide: one per non-empty line. */
export const listItems = (body: string): string[] => body.split('\n').map((l) => l.trim()).filter(Boolean);

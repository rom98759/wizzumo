import type { ReactNode } from 'react';
import type { ContentLayout } from '../../../../shared/content.ts';
import s from './screens.module.css';

/**
 * The words of an information slide in each layout. The TV passes plain text, the editor passes its fields:
 * both draw the same slide. `items` = the points of a bulleted slide; `after` = what follows (editor buttons).
 */
export function ContentText({ layout = 'classic', title, body, items, fit, after }: {
  layout?: ContentLayout | undefined;
  title: ReactNode;
  body: ReactNode;
  items: ReactNode[];
  fit: number;
  after?: ReactNode;
}) {
  switch (layout) {
    case 'title':
      return (
        <div className={s.hero}>
          <h1 className={`${s.q} ${s.heroTitle}`} data-fit={fit}>{title}</h1>
          <p className={s.subtitle}>{body}</p>
          {after}
        </div>
      );
    case 'list':
      return (
        <>
          <h1 className={s.q} data-fit={fit}>{title}</h1>
          <ul className={s.bullets}>
            {items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
          {after}
        </>
      );
    case 'quote':
      return (
        <figure className={s.quote}>
          <span className={s.quoteMark} aria-hidden="true">“</span>
          <blockquote className={s.quoteText}>{body}</blockquote>
          <figcaption className={s.quoteBy}>— {title}</figcaption>
          {after}
        </figure>
      );
    case 'media':
      return (
        <>
          <h1 className={s.caption}>{title}</h1>
          {after}
        </>
      );
    case 'classic':
      return (
        <>
          <h1 className={s.q} data-fit={fit}>{title}</h1>
          {body !== null && body !== '' && <p className={s.contentText}>{body}</p>}
          {after}
        </>
      );
  }
}

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { mediaLayout, type MediaLayout, type SlideShape } from '../../../../shared/media.ts';
import type { Media as MediaT } from '../../../../shared/quiz.ts';
import { Media } from './Media.tsx';
import s from './screens.module.css';

const YOUTUBE_RATIO = 16 / 9;
/** steps down the type scale a question may take to fit above its answers (screens.module.css) */
const MAX_SHRINK = 3;

/** The layout a slide's media gets, once its shape is known (auto picks top or beside from it). */
export type Placement = { layout: MediaLayout | 'none'; ratio: number | null; onRatio: (r: number) => void };

/** Fixed by the slide's content (not by measuring the screen), so the TV, the editor and its thumbnails agree. */
export function useMediaLayout(media: MediaT, shape: SlideShape): Placement {
  const [ratio, setRatio] = useState<number | null>(null);
  const known = media?.type === 'youtube' ? YOUTUBE_RATIO : ratio;
  return { layout: media ? mediaLayout(media, known, shape) : 'none', ratio: known, onRatio: setRatio };
}

/**
 * A slide's text, its media and what comes under the text (answers, a hint), in the space between the
 * top line and the timer. The media takes exactly the room left: above, beside or behind, never over the text.
 */
export function Placed({ media, place, text, below, paused, muted, editing }: {
  media: MediaT;
  /** from useMediaLayout, called by the screen so its top line and timer can follow the layout too */
  place: Placement;
  text: ReactNode;
  below?: ReactNode;
  paused?: boolean;
  muted?: boolean;
  /** the editor draws its own media (with drop zones), only the layout is shared */
  editing?: (layout: MediaLayout | 'none', slot: (child: ReactNode) => ReactNode, onRatio: (r: number) => void) => ReactNode;
}) {
  const { layout, ratio, onRatio } = place;
  const box = useRef<HTMLDivElement>(null);
  // beside a media the text has half the width: if it still overflows, everything in it gets smaller
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const col = box.current?.querySelector<HTMLElement>(`.${s.textCol}`);
    if (col && !tight && col.scrollHeight > col.clientHeight + 1) setTight(true);
  });
  // Above the answers the text only gets the room they leave: a question too tall for it steps down the type
  // scale. Worked out again from its own size whenever the room or the text changes size (fonts loading,
  // answers opening, typing in the editor), so a passing squeeze never leaves it small.
  const [shrink, setShrink] = useState(0);
  useLayoutEffect(() => {
    const placed = box.current;
    const room = placed?.querySelector<HTMLElement>(`:scope > .${s.text}`);
    if (!placed || !room) return;
    const fit = () => {
      let n = 0;
      placed.dataset.shrink = '0';
      while (n < MAX_SHRINK && room.scrollHeight > room.clientHeight + 1) placed.dataset.shrink = String(++n);
      setShrink(n);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(room);
    for (const child of room.children) watch.observe(child);
    return () => watch.disconnect();
  }, [layout, text]);
  const slot = (child: ReactNode) => (
    <div className={s.slot} data-kind={media?.type} style={{ '--ratio': ratio ?? YOUTUBE_RATIO } as CSSProperties}>
      {child}
    </div>
  );
  const shown = editing
    ? editing(layout, slot, onRatio)
    : media && layout !== 'full'
      ? slot(<Media media={media} paused={paused} muted={muted} onRatio={onRatio} />)
      : media && <Media media={media} full paused={paused} muted={muted} onRatio={onRatio} />;
  if (layout === 'left' || layout === 'right') {
    return (
      <div ref={box} className={s.placed} data-layout={layout} data-below={!!below} data-tight={tight}>
        <div className={s.textCol}>
          {text}
          {below}
        </div>
        {shown}
      </div>
    );
  }
  return (
    <div ref={box} className={s.placed} data-layout={layout} data-kind={media?.type} data-shrink={shrink}>
      <div className={s.text}>{text}</div>
      {layout === 'top' ? shown : layout === 'full' ? shown : null}
      {below && <div className={s.below}>{below}</div>}
    </div>
  );
}

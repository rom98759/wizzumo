import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { besideIsBigger, mediaLayout, type MediaLayout } from '../../../../shared/media.ts';
import type { Media as MediaT } from '../../../../shared/quiz.ts';
import { Media } from './Media.tsx';
import s from './screens.module.css';

const YOUTUBE_RATIO = 16 / 9;

/** The layout a slide's media gets, once its shape is known (auto picks top or beside from it). */
export type Placement = {
  layout: MediaLayout | 'none';
  ratio: number | null;
  onRatio: (r: number) => void;
  /** auto only: the media turned out too small above the answers, it goes beside instead */
  onCramped: (() => void) | null;
};

export function useMediaLayout(media: MediaT): Placement {
  const [ratio, setRatio] = useState<number | null>(null);
  const [cramped, setCramped] = useState(false);
  const url = media?.url;
  useEffect(() => setCramped(false), [url, media?.place]);
  const known = media?.type === 'youtube' ? YOUTUBE_RATIO : ratio;
  const layout = media ? mediaLayout(media, known, cramped) : 'none';
  const measured = media?.place === 'auto' && layout === 'top' && known !== null;
  return { layout, ratio: known, onRatio: setRatio, onCramped: measured ? () => setCramped(true) : null };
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
  const { layout, ratio, onRatio, onCramped } = place;
  const box = useRef<HTMLDivElement>(null);
  // beside a media the text has half the width: if it still overflows, everything in it gets smaller
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const col = box.current?.querySelector<HTMLElement>(`.${s.textCol}`);
    if (col && !tight && col.scrollHeight > col.clientHeight + 1) setTight(true);
  });
  // measured before paint: the media never shows up small above the answers, then jumps
  useLayoutEffect(() => {
    const el = box.current;
    const slotEl = el?.querySelector<HTMLElement>(`.${s.slot}`);
    if (!onCramped || !el || !slotEl || ratio === null) return;
    const gap = parseFloat(getComputedStyle(el).rowGap) || 0;
    if (besideIsBigger(el.getBoundingClientRect(), slotEl.getBoundingClientRect(), ratio, gap * 1.5)) onCramped();
  }, [onCramped, ratio, layout]);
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
    <div ref={box} className={s.placed} data-layout={layout} data-kind={media?.type}>
      <div className={s.text}>{text}</div>
      {layout === 'top' ? shown : layout === 'full' ? shown : null}
      {below && <div className={s.below}>{below}</div>}
    </div>
  );
}

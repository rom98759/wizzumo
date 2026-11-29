import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CLOUD_W, layoutCloud } from '../cloud.ts';
import s from './screens.module.css';

/** Width / height of the text at a given font size, with the screen's display font. */
function measurer(el: HTMLElement): (text: string, size: number) => number {
  const ctx = document.createElement('canvas').getContext('2d');
  const style = getComputedStyle(el);
  const family = style.getPropertyValue('--font-display').trim() || style.fontFamily;
  if (!ctx) return (text, size) => text.length * size * 0.62;
  ctx.font = `800 100px ${family}`;
  return (text, size) => (ctx.measureText(text).width / 100) * size;
}

/**
 * The players' words as a cloud filling the space it is given. Laid out in abstract units (cloud.ts) and
 * drawn in % and container units, so it fits the same at any screen size or zoom.
 */
export function WordCloud({ words }: { words: { text: string; count: number }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState<number | null>(null);
  // the display font may still be loading on the first draw: lay out again once it is there
  const [fonts, setFonts] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => el.clientHeight > 0 && setAspect(el.clientWidth / el.clientHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => void document.fonts?.ready.then(() => setFonts((n) => n + 1)), []);
  const placed = useMemo(() => (aspect && box.current ? layoutCloud(words, aspect, measurer(box.current)) : []), [words, aspect, fonts]);
  const height = aspect ? CLOUD_W / aspect : 1;
  return (
    <div ref={box} className={s.cloud}>
      {placed.map((w) => (
        <span
          key={w.text}
          className={s.cloudWord}
          data-tone={w.rank % 3}
          style={{ left: `${(w.x / CLOUD_W) * 100}%`, top: `${(w.y / height) * 100}%`, fontSize: `${w.size / 10}cqw`, '--i': w.rank } as CSSProperties}
        >
          {w.text}
        </span>
      ))}
    </div>
  );
}

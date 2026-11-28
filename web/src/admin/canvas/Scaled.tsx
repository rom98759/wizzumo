import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { fitScale } from './model.ts';
import c from './canvas.module.css';

/**
 * Lays its child out at the real screen size (a 1280×720 TV, a 390×780 phone) and scales it down,
 * so the preview wraps text exactly like the game does. Without `width` it fills its parent.
 */
export function Scaled({ w, h, width, children, className = '' }: { w: number; h: number; width?: number; children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0);
  useLayoutEffect(() => {
    if (width !== undefined || !box.current) return;
    const el = box.current;
    const ro = new ResizeObserver(() => setFit(fitScale(el.clientWidth, el.clientHeight, w, h)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h, width]);
  const scale = width !== undefined ? width / w : fit;
  const frame = (
    <div className={`${c.scaled} ${className}`} style={{ width: w * scale, height: h * scale }}>
      <div className={c.inner} style={{ width: w, height: h, transform: `scale(${scale})` }}>{children}</div>
    </div>
  );
  if (width !== undefined) return frame;
  return <div ref={box} className={c.fill}>{scale > 0 && frame}</div>;
}

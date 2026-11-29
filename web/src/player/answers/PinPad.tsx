import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { PinBoard } from '../../../../shared/quiz.ts';
import { boardRatio, boardSrc } from '../../../../shared/pin.ts';
import { t } from '../../i18n/fr.ts';
import { boardBox, panBy, startView, zoomBy, type PinView } from '../pinView.ts';
import s from './answers.module.css';

const ZOOM_STEP = 1.6;

/** A fixed crosshair; the map slides under the finger, zooms with two fingers or −/+, and « Ici ! » sends the point under the crosshair. */
export function PinPad({ board, busy, onSubmit }: { board: PinBoard; busy: boolean; onSubmit: (p: { x: number; y: number }) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<PinView>(startView);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const ratio = boardRatio(board);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const box = boardBox(view, ratio, size.w, size.h);
  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const move = (e: PointerEvent) => {
    const all = pointers.current;
    const prev = all.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    if (all.size === 2) {
      const other = [...all.entries()].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      if (before > 0) setView((v) => zoomBy(v, after / before));
    } else {
      setView((v) => panBy(v, next.x - prev.x, next.y - prev.y, box.width, box.height));
    }
    all.set(e.pointerId, next);
  };
  const up = (e: PointerEvent) => pointers.current.delete(e.pointerId);

  return (
    <div className={s.grow}>
      <div
        ref={frame}
        className={s.pinFrame}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={(e) => setView((v) => zoomBy(v, e.deltaY < 0 ? 1.15 : 1 / 1.15))}
        role="application"
        aria-label={t.answer.pinPad}
      >
        {size.w > 0 && <img className={s.pinBoard} src={boardSrc(board)} alt="" draggable={false} style={{ width: box.width, height: box.height, left: box.left, top: box.top }} />}
        <span className={s.pinCross} aria-hidden="true" />
        <div className={s.pinZoom}>
          <button type="button" className={s.step} aria-label={t.answer.zoomIn} onClick={() => setView((v) => zoomBy(v, ZOOM_STEP))}>+</button>
          <button type="button" className={s.step} aria-label={t.answer.zoomOut} onClick={() => setView((v) => zoomBy(v, 1 / ZOOM_STEP))}>−</button>
        </div>
      </div>
      <p className={s.pinHint}>{t.answer.pinHint}</p>
      <button className={s.go} type="button" disabled={busy} aria-busy={busy} onClick={() => onSubmit(view.center)}>{t.answer.pinSend}</button>
    </div>
  );
}

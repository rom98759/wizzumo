import { useRef, useState, type PointerEvent } from 'react';
import { DOODLE_COLORS, DOODLE_GRID, DOODLE_PAPER, fitDoodle, parseDoodle } from '../../../shared/doodle.ts';
import { t } from '../i18n/fr.ts';
import { Phone } from './Phone.tsx';
import { appendPoint, canStartStroke, inkUsed, toPoint, type Stroke } from './doodlePad.ts';
import s from './player.module.css';

const SCALE = DOODLE_GRID - 1;

/** Back from a saved drawing (grid cells) to the 0..1 points the pad works in. */
function reopen(avatar: string | undefined): Stroke[] {
  const d = avatar ? parseDoodle(avatar) : null;
  return d ? d.map((st) => ({ c: st.c, pts: st.pts.map(([x, y]) => [x / SCALE, y / SCALE] as [number, number]) })) : [];
}

/**
 * Finger drawing for the avatar. `onChange` fires when a stroke ends (the TV can follow along);
 * `onDone` gets the packed drawing; `onBack` leaves without keeping anything new.
 */
export function DoodlePad({ initial, onChange, onDone, onBack }: {
  initial?: string | undefined;
  onChange?: ((packed: string) => void) | undefined;
  onDone: (packed: string) => void;
  onBack: () => void;
}) {
  const [strokes, setStrokes] = useState<Stroke[]>(() => reopen(initial));
  const [color, setColor] = useState(1);
  const latest = useRef(strokes);
  latest.current = strokes;
  const live = useRef(false);
  const pad = useRef<SVGSVGElement>(null);
  const ink = inkUsed(strokes);
  const room = canStartStroke(strokes);
  const packed = fitDoodle(strokes);

  const at = (e: PointerEvent) => toPoint(pad.current!.getBoundingClientRect(), e.clientX, e.clientY);

  function down(e: PointerEvent<SVGSVGElement>) {
    if (!room || !e.isPrimary) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // the pointer is already gone: the stroke still starts, it just can't follow a finger leaving the pad
    }
    live.current = true;
    const p = at(e);
    setStrokes((all) => [...all, { c: color, pts: [p] }]);
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!live.current) return;
    const p = at(e);
    setStrokes((all) => all.map((st, i) => (i === all.length - 1 ? appendPoint(st, p) : st)));
  }
  function up() {
    if (!live.current) return;
    live.current = false;
    // earlier moves are committed by now: tell the TV what the drawing looks like
    const p = fitDoodle(latest.current);
    if (p) onChange?.(p);
  }
  function change(next: Stroke[]) {
    setStrokes(next);
    const p = fitDoodle(next);
    if (p) onChange?.(p);
  }

  return (
    <Phone>
      <div className={s.doodle}>
        <h1 className={s.title}>{t.doodle.title}</h1>
        <p className={s.hint}>{t.doodle.hint}</p>
        <svg
          ref={pad}
          className={s.pad}
          viewBox={`0 0 ${DOODLE_GRID} ${DOODLE_GRID}`}
          role="img"
          aria-label={t.doodle.padLabel}
          style={{ background: DOODLE_PAPER }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <path className={s.padOutside} fillRule="evenodd" d="M0 0H64V64H0Z M1 32a31 31 0 1 0 62 0a31 31 0 1 0 -62 0" />
          <circle className={s.padGuide} cx="32" cy="32" r="31" />
          <g fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
            {strokes.map((st, i) =>
              st.pts.length === 1 ? (
                <circle key={i} cx={st.pts[0]![0] * SCALE} cy={st.pts[0]![1] * SCALE} r="2.25" fill={DOODLE_COLORS[st.c]} />
              ) : (
                <polyline key={i} points={st.pts.map(([x, y]) => `${x * SCALE},${y * SCALE}`).join(' ')} stroke={DOODLE_COLORS[st.c]} />
              ),
            )}
          </g>
        </svg>
        <div className={s.inks} role="group" aria-label={t.doodle.padLabel}>
          {DOODLE_COLORS.map((c, i) => (
            <button key={c} type="button" className={s.ink} style={{ background: c }} aria-pressed={i === color} aria-label={t.doodle.colors[i]} onClick={() => setColor(i)} />
          ))}
        </div>
        <div className={s.gauge} role="progressbar" aria-label={t.doodle.ink} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((1 - ink) * 100)}>
          <i style={{ width: `${Math.round((1 - ink) * 100)}%` }} />
        </div>
        {(!room || ink >= 1) && <p className={s.formError} role="status">{t.doodle.full}</p>}
        <div className={s.doodleTools}>
          <button className="btn btn-secondary" type="button" disabled={!strokes.length} onClick={() => change(strokes.slice(0, -1))}>{t.doodle.undo}</button>
          <button className="btn btn-secondary" type="button" disabled={!strokes.length} onClick={() => change([])}>{t.doodle.clear}</button>
        </div>
      </div>
      <div className={s.doodleBar}>
        <button className="btn btn-secondary btn-lg" type="button" onClick={onBack}>{t.doodle.back}</button>
        <button className="btn btn-primary btn-lg" type="button" disabled={!packed} onClick={() => packed && onDone(packed)}>{t.doodle.keep}</button>
      </div>
    </Phone>
  );
}

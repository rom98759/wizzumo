import { useRef, useState, type PointerEvent } from 'react';
import { DOODLE_COLORS, DOODLE_GRID, DOODLE_PAPER, DOODLE_WIDTHS, fitDoodle, parseDoodle } from '../../../shared/doodle.ts';
import { encodeDressed, parseDressed } from '../../../shared/dressed.ts';
import { t } from '../i18n/fr.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Phone } from './Phone.tsx';
import { appendPoint, canStartStroke, inkUsed, toPoint, type Stroke } from './doodlePad.ts';
import s from './player.module.css';
import d from './doodle.module.css';

const SCALE = DOODLE_GRID - 1;
/** The three positions of the size slider (thin, medium, thick) as indexes into DOODLE_WIDTHS. */
const WIDTH_OF = [1, 0, 2] as const;

/** Back from a saved drawing (grid cells) to the 0..1 points the pad works in. */
function reopen(packed: string | null | undefined): Stroke[] {
  const d = packed ? parseDoodle(packed) : null;
  return d ? d.map((st) => ({ c: st.c, w: st.w, pts: st.pts.map(([x, y]) => [x / SCALE, y / SCALE] as [number, number]) })) : [];
}

/**
 * Finger drawing for the avatar. Opened on a character, it draws over it (the character stays and can be
 * kept bare); otherwise it is a drawing of its own. `onChange` fires when a stroke ends (the TV can follow
 * along); `onDone` gets the new avatar; `onBack` leaves without keeping anything new.
 */
export function DoodlePad({ initial, color, onChange, onDone, onBack }: {
  initial?: string | undefined;
  color?: string | undefined;
  onChange?: ((avatar: string) => void) | undefined;
  onDone: (avatar: string) => void;
  onBack: () => void;
}) {
  const look = parseDressed(initial);
  const character = look ? { ...look, ink: null } : null;
  const [strokes, setStrokes] = useState<Stroke[]>(() => reopen(look ? look.ink : initial));
  const [pen, setPen] = useState(1);
  const [size, setSize] = useState(1);
  const latest = useRef(strokes);
  latest.current = strokes;
  const live = useRef(false);
  const pad = useRef<SVGSVGElement>(null);
  const ink = inkUsed(strokes);
  const room = canStartStroke(strokes);
  const packed = fitDoodle(strokes);
  const width = DOODLE_WIDTHS[WIDTH_OF[size]!];

  /** The avatar these strokes make: over the character, or the drawing alone (null when there is nothing to keep). */
  const avatarOf = (p: string | null): string | null => (character ? encodeDressed({ ...character, ink: p }) : p);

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
    setStrokes((all) => [...all, { c: pen, w: WIDTH_OF[size]!, pts: [p] }]);
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!live.current) return;
    const p = at(e);
    setStrokes((all) => all.map((st, i) => (i === all.length - 1 ? appendPoint(st, p) : st)));
  }
  function report(all: Stroke[]) {
    const a = avatarOf(fitDoodle(all));
    if (a) onChange?.(a);
  }
  function up() {
    if (!live.current) return;
    live.current = false;
    // earlier moves are committed by now: tell the TV what the drawing looks like
    report(latest.current);
  }
  function change(next: Stroke[]) {
    setStrokes(next);
    report(next);
  }

  const body = (
    <svg
      ref={pad}
      className={d.pad}
      viewBox={`0 0 ${DOODLE_GRID} ${DOODLE_GRID}`}
      role="img"
      aria-label={t.doodle.padLabel}
      style={character ? undefined : { background: DOODLE_PAPER }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {!character && (
        <>
          <path className={d.padOutside} fillRule="evenodd" d="M0 0H64V64H0Z M1 32a31 31 0 1 0 62 0a31 31 0 1 0 -62 0" />
          <circle className={d.padGuide} cx="32" cy="32" r="31" />
        </>
      )}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {strokes.map((st, i) => {
          const w = DOODLE_WIDTHS[st.w ?? 0]!;
          return st.pts.length === 1 ? (
            <circle key={i} cx={st.pts[0]![0] * SCALE} cy={st.pts[0]![1] * SCALE} r={w / 2} fill={DOODLE_COLORS[st.c]} />
          ) : (
            <polyline key={i} points={st.pts.map(([x, y]) => `${x * SCALE},${y * SCALE}`).join(' ')} stroke={DOODLE_COLORS[st.c]} strokeWidth={w} />
          );
        })}
      </g>
    </svg>
  );

  return (
    <Phone>
      <div className={d.doodle}>
        <h1 className={s.title}>{t.doodle.title}</h1>
        <p className={s.hint}>{character ? t.doodle.overHint : t.doodle.hint}</p>
        {character ? (
          <div className={d.padWrap}>
            <div className={d.padChar}>
              <Avatar emoji={encodeDressed(character)} color={color} size="fit" />
            </div>
            {body}
          </div>
        ) : (
          body
        )}
        <div className={d.inks} role="group" aria-label={t.doodle.padLabel}>
          {DOODLE_COLORS.map((c, i) => (
            <button key={c} type="button" className={d.ink} style={{ background: c }} aria-pressed={i === pen} aria-label={t.doodle.colors[i]} onClick={() => setPen(i)} />
          ))}
        </div>
        <label className={d.sizeRow}>
          <span>{t.doodle.size}</span>
          <input type="range" min={0} max={2} step={1} value={size} aria-valuetext={t.doodle.sizes[size]} onChange={(e) => setSize(Number(e.target.value))} />
          <svg className={d.sizeDot} viewBox="0 0 12 12" aria-hidden="true">
            <circle cx="6" cy="6" r={width / 2} fill={DOODLE_COLORS[pen]} />
          </svg>
          <span className={d.sizeName}>{t.doodle.sizes[size]}</span>
        </label>
        <div className={d.gauge} role="progressbar" aria-label={t.doodle.ink} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((1 - ink) * 100)}>
          <i style={{ width: `${Math.round((1 - ink) * 100)}%` }} />
        </div>
        {(!room || ink >= 1) && <p className={s.formError} role="status">{t.doodle.full}</p>}
        <div className={d.doodleTools}>
          <button className="btn btn-secondary" type="button" disabled={!strokes.length} onClick={() => change(strokes.slice(0, -1))}>{t.doodle.undo}</button>
          <button className="btn btn-secondary" type="button" disabled={!strokes.length} onClick={() => change([])}>{t.doodle.clear}</button>
        </div>
      </div>
      <div className={d.doodleBar}>
        <button className="btn btn-secondary btn-lg" type="button" onClick={onBack}>{t.doodle.back}</button>
        <button
          className="btn btn-primary btn-lg"
          type="button"
          disabled={!character && !packed}
          onClick={() => {
            const a = avatarOf(packed);
            if (a) onDone(a);
          }}
        >
          {character && !strokes.length ? t.doodle.keepNone : t.doodle.keep}
        </button>
      </div>
    </Phone>
  );
}

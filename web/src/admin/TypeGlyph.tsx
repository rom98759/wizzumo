import type { ReactNode } from 'react';
import type { CardId } from './sidePanel.ts';

const A = ['var(--ans-1)', 'var(--ans-2)', 'var(--ans-3)', 'var(--ans-4)'] as const;
const GROUND = 'var(--text-3)';

const tile = (x: number, y: number, w: number, c: string, o = 1) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height="11" rx="2" fill={c} opacity={o} />;

/** A small drawing of what the players see for each type, in the answer colours only. */
const DRAWINGS: Record<CardId, ReactNode> = {
  quiz: (
    <>
      {tile(6, 14, 26, A[0])}
      {tile(34, 14, 26, A[1])}
      {tile(6, 27, 26, A[2])}
      {tile(34, 27, 26, A[3])}
    </>
  ),
  true_false: (
    <>
      {tile(6, 16, 26, A[1])}
      {tile(34, 16, 26, A[0])}
    </>
  ),
  slider: (
    <>
      <rect x="8" y="23" width="50" height="4" rx="2" fill={GROUND} opacity="0.5" />
      <rect x="28" y="23" width="14" height="4" rx="2" fill={A[1]} />
      <circle cx="36" cy="25" r="5" fill={A[0]} />
    </>
  ),
  open: (
    <>
      <rect x="8" y="17" width="50" height="16" rx="3" fill="none" stroke={GROUND} strokeWidth="2" />
      <rect x="13" y="23" width="20" height="4" rx="2" fill={GROUND} />
    </>
  ),
  order: (
    <>
      <rect x="8" y="12" width="46" height="8" rx="2" fill={A[1]} />
      <rect x="8" y="22" width="36" height="8" rx="2" fill={A[2]} />
      <rect x="8" y="32" width="26" height="8" rx="2" fill={A[0]} />
    </>
  ),
  pin: (
    <>
      <rect x="6" y="10" width="54" height="30" rx="3" fill={A[1]} opacity="0.25" />
      <circle cx="30" cy="22" r="6" fill={A[0]} />
      <circle cx="30" cy="22" r="2" fill="var(--bg)" />
      <path d="M30 28v7" stroke={A[0]} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  poll: (
    <>
      <rect x="10" y="26" width="12" height="14" rx="2" fill={A[0]} />
      <rect x="27" y="14" width="12" height="26" rx="2" fill={A[1]} />
      <rect x="44" y="22" width="12" height="18" rx="2" fill={A[2]} />
    </>
  ),
  scale: (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={7 + i * 11} y="19" width="9" height="14" rx="2" fill={A[1]} opacity={0.3 + i * 0.17} />
      ))}
    </>
  ),
  word_cloud: (
    <>
      <rect x="10" y="14" width="34" height="9" rx="4.5" fill={A[0]} />
      <rect x="30" y="26" width="26" height="6" rx="3" fill={A[1]} />
      <rect x="12" y="29" width="14" height="5" rx="2.5" fill={A[3]} />
      <rect x="40" y="35" width="14" height="4" rx="2" fill={A[2]} />
    </>
  ),
  brainstorm: (
    <>
      <rect x="8" y="13" width="15" height="15" rx="2" fill={A[2]} transform="rotate(-6 15 20)" />
      <rect x="26" y="19" width="15" height="15" rx="2" fill={A[0]} transform="rotate(4 33 26)" />
      <rect x="44" y="12" width="15" height="15" rx="2" fill={A[1]} transform="rotate(-3 51 19)" />
    </>
  ),
  pin_opinion: (
    <>
      <rect x="6" y="9" width="54" height="32" rx="3" fill={A[1]} opacity="0.3" />
      {[[16, 20], [30, 28], [44, 17], [24, 33], [50, 31]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3.2" fill={A[0]} />
      ))}
    </>
  ),
  open_opinion: (
    <>
      <rect x="7" y="11" width="52" height="14" rx="3" fill={A[2]} />
      <rect x="12" y="16" width="30" height="4" rx="2" fill="var(--surface-2)" />
      <rect x="7" y="29" width="40" height="10" rx="3" fill={A[0]} opacity="0.85" />
    </>
  ),
  nps: (
    <>
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={5 + i * 5.2} y="20" width="4" height="12" rx="1" fill={i <= 6 ? A[0] : i <= 8 ? GROUND : A[1]} opacity={i >= 7 && i <= 8 ? 0.5 : 1} />
      ))}
    </>
  ),
  content: (
    <>
      <rect x="10" y="14" width="34" height="7" rx="2" fill={GROUND} />
      <rect x="10" y="26" width="46" height="4" rx="2" fill={GROUND} opacity="0.5" />
      <rect x="10" y="33" width="38" height="4" rx="2" fill={GROUND} opacity="0.5" />
    </>
  ),
  title_slide: (
    <>
      <rect x="11" y="17" width="44" height="9" rx="2" fill={GROUND} />
      <rect x="20" y="30" width="26" height="4" rx="2" fill={GROUND} opacity="0.5" />
    </>
  ),
  list_slide: (
    <>
      {[14, 23, 32].map((y) => (
        <g key={y}>
          <circle cx="12" cy={y + 2} r="2" fill={A[0]} />
          <rect x="17" y={y} width={y === 23 ? 30 : 38} height="4" rx="2" fill={GROUND} opacity="0.6" />
        </g>
      ))}
    </>
  ),
  quote_slide: (
    <>
      <path d="M10 14h6v6l-3 5h-3l2-5h-2zM19 14h6v6l-3 5h-3l2-5h-2z" fill={A[0]} />
      <rect x="29" y="16" width="27" height="4" rx="2" fill={GROUND} />
      <rect x="10" y="27" width="46" height="4" rx="2" fill={GROUND} />
      <rect x="36" y="36" width="20" height="3" rx="1.5" fill={GROUND} opacity="0.5" />
    </>
  ),
  image_slide: (
    <>
      <rect x="6" y="9" width="54" height="26" rx="3" fill={A[1]} opacity="0.35" />
      <path d="M10 33l12-13 9 9 6-5 19 9z" fill={A[1]} />
      <circle cx="46" cy="16" r="3" fill={A[2]} />
      <rect x="18" y="39" width="30" height="4" rx="2" fill={GROUND} opacity="0.6" />
    </>
  ),
  video_slide: (
    <>
      <rect x="6" y="9" width="54" height="32" rx="3" fill={GROUND} opacity="0.8" />
      <path d="M29 18v14l11-7z" fill="var(--surface-2)" />
    </>
  ),
};

export function TypeGlyph({ type }: { type: CardId }) {
  return (
    <svg viewBox="0 0 66 50" width="100%" aria-hidden="true" focusable="false">
      <rect width="66" height="50" rx="6" fill="var(--surface-2)" />
      {DRAWINGS[type]}
    </svg>
  );
}

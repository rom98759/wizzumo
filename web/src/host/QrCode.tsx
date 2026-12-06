import type { QrGrid } from '../../../shared/protocol.ts';
import { qrModules, type QrShape } from './qr.ts';
import s from './host.module.css';

const QUIET = 2;

/** The players' QR code, drawn in the theme's colours; the finders stay plain squares whatever the shape. */
export function QrCode({ qr, shape, label }: { qr: QrGrid; shape: QrShape; label: string }) {
  const end = qr.size - 7;
  const finders = [
    [0, 0],
    [end, 0],
    [0, end],
  ] as const;
  const modules = qrModules(qr);
  return (
    <svg className={s.qr} viewBox={`${-QUIET} ${-QUIET} ${qr.size + 2 * QUIET} ${qr.size + 2 * QUIET}`} role="img" aria-label={label} shapeRendering={shape === 'square' ? 'crispEdges' : 'geometricPrecision'}>
      <rect className={s.qrCard} x={-QUIET} y={-QUIET} width={qr.size + 2 * QUIET} height={qr.size + 2 * QUIET} rx={1.5} />
      <g className={s.qrInk}>
        {finders.map(([x, y]) => (
          <path key={`${x}-${y}`} fillRule="evenodd" d={`M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`} />
        ))}
        {shape === 'square' && <path d={modules.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')} />}
        {shape === 'rounded' && modules.map(([x, y]) => <rect key={`${x}-${y}`} x={x + 0.05} y={y + 0.05} width={0.9} height={0.9} rx={0.3} />)}
        {shape === 'dots' && modules.map(([x, y]) => <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.45} />)}
      </g>
    </svg>
  );
}

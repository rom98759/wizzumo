import type { QrGrid } from '../../../shared/protocol.ts';

/** How the QR's small squares are drawn; the three corner finders always stay plain squares, so phones still read it. */
export const QR_SHAPES = ['square', 'rounded', 'dots'] as const;
export type QrShape = (typeof QR_SHAPES)[number];

const FINDER = 7;

/** One of the three 7 × 7 finder squares (top left, top right, bottom left). */
export function isFinder(x: number, y: number, size: number): boolean {
  const left = x < FINDER;
  const top = y < FINDER;
  return (left && top) || (!left && x >= size - FINDER && top) || (left && !top && y >= size - FINDER);
}

/** The dark modules to draw one by one, as [x, y]: the finders are drawn whole apart. */
export function qrModules(qr: QrGrid): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < qr.bits.length; i++) {
    const x = i % qr.size;
    const y = Math.floor(i / qr.size);
    if (qr.bits[i] === '1' && !isFinder(x, y, qr.size)) out.push([x, y]);
  }
  return out;
}

export const QR_SHAPE_KEY = 'kl:qrShape';

/** The shape chosen on this TV, the classic square by default. */
export function savedQrShape(stored: string | null): QrShape {
  return (QR_SHAPES as readonly string[]).includes(stored ?? '') ? (stored as QrShape) : 'square';
}

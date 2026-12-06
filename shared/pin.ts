import type { Answer, MapId, PinBoard, PinQuestion } from './quiz.ts';

/**
 * Built-in maps, drawn by scripts/build-maps.ts in an equirectangular projection: x follows the longitude,
 * y the latitude, the width stretched by cos(middle latitude) so shapes look right. A point on a board is
 * { x, y } in 0..1 from the top left corner, whatever the size it is drawn at.
 */
export const MAPS: Record<MapId, { west: number; east: number; south: number; north: number; stretch: boolean; radius: number }> = {
  france: { west: -5.6, east: 10, south: 41.2, north: 51.3, stretch: true, radius: 50 },
  europe: { west: -25, east: 45, south: 34, north: 72, stretch: true, radius: 200 },
  monde: { west: -180, east: 180, south: -58, north: 84, stretch: false, radius: 800 },
};
export const MAP_IDS = Object.keys(MAPS) as MapId[];

/** A pin slide moved onto a built-in map: the answer and the circle start again in the middle, at the map's size. */
export const onMap = (map: MapId) => ({ board: { kind: 'map' as const, map }, target: { x: 0.5, y: 0.5 }, radius: MAPS[map].radius });
/** Pins drop farthest first over this fixed time, so a phone knows when the TV is done without counting them. */
export const PIN_DROP_MS = 3000;
/** a photo has no km: distances are in % of its width */
export const IMAGE_RADIUS = 5;
/** past the circle, points fall to zero at this many radii */
const ZERO_AT = 4;
const EARTH_KM = 6371;

export type Point = { x: number; y: number };
export type LatLon = { lat: number; lon: number };

const rad = (d: number) => (d * Math.PI) / 180;

export function mapRatio(id: MapId): number {
  const m = MAPS[id];
  const width = (m.east - m.west) * (m.stretch ? Math.cos(rad((m.north + m.south) / 2)) : 1);
  return width / (m.north - m.south);
}

/** the picture to draw: a built-in map from web/public/maps, or the uploaded photo */
export const boardSrc = (b: PinBoard) => (b.kind === 'map' ? `/maps/${b.map}.svg` : b.url);

/** width / height of the board */
export const boardRatio = (b: PinBoard): number => (b.kind === 'map' ? mapRatio(b.map) : b.ratio);

export function toLatLon(id: MapId, p: Point): LatLon {
  const m = MAPS[id];
  return { lat: m.north - p.y * (m.north - m.south), lon: m.west + p.x * (m.east - m.west) };
}

export function fromLatLon(id: MapId, g: LatLon): Point {
  const m = MAPS[id];
  return { x: (g.lon - m.west) / (m.east - m.west), y: (m.north - g.lat) / (m.north - m.south) };
}

export function haversineKm(a: LatLon, b: LatLon): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type Distance = { value: number; unit: 'km' | '%' };

/** How far a pin is from the target: km on a map, % of the width on a photo; rounded. */
export function pinDistance(b: PinBoard, a: Point, target: Point): Distance {
  if (b.kind === 'map') return { value: Math.round(haversineKm(toLatLon(b.map, a), toLatLon(b.map, target))), unit: 'km' };
  return { value: Math.round(Math.hypot(a.x - target.x, (a.y - target.y) / b.ratio) * 100), unit: '%' };
}

const KM_PER_DEGREE = 111.32;

/** The full-points circle as a share of the board's height (a latitude degree is the same everywhere). */
export function radiusOnBoard(b: PinBoard, radius: number): number {
  if (b.kind === 'image') return (radius / 100) * b.ratio;
  const m = MAPS[b.map];
  return radius / (KM_PER_DEGREE * (m.north - m.south));
}

export const defaultRadius = (b: PinBoard) => (b.kind === 'map' ? MAPS[b.map].radius : IMAGE_RADIUS);

/** 1 inside the circle, then down to 0 at ZERO_AT radii. */
export function pinAccuracy(distance: number, radius: number): number {
  if (distance <= radius) return 1;
  return Math.max(0, 1 - (distance - radius) / ((ZERO_AT - 1) * radius));
}

export const isPoint = (v: unknown): v is Point =>
  typeof v === 'object' && v !== null && [(v as Point).x, (v as Point).y].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1);

export function accuracy(q: PinQuestion, a: Answer): number {
  if (!('x' in a) || !isPoint(a)) return 0;
  return pinAccuracy(pinDistance(q.board, a, q.target).value, q.radius);
}

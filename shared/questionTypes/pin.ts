import type { MapId, PinBoard, PinQuestion } from '../quiz.ts';
import { MAP_IDS, defaultRadius, fromLatLon, isPoint } from '../pin.ts';
import { LIMITS, isRaw, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

// an upload, a web image, or one of the game's own pictures (characters, maps), never another local path
const SAFE_URL = /^(\/uploads\/|\/(avatars|maps)\/[\w-]+\.svg$|https?:\/\/)/;

function readBoard(raw: Raw, fail: (key: string, message: string) => void): PinBoard {
  const b = raw.board;
  if (!isRaw(b)) {
    fail('board', 'Choisis une carte ou une image.');
    return { kind: 'map', map: 'france' };
  }
  if (b.kind === 'map') {
    if (MAP_IDS.includes(b.map as MapId)) return { kind: 'map', map: b.map as MapId };
    fail('board.map', `Carte inconnue (${MAP_IDS.join(', ')}).`);
    return { kind: 'map', map: 'france' };
  }
  if (b.kind === 'image') {
    const url = typeof b.url === 'string' ? b.url.trim() : '';
    if (!url) fail('board.url', "L'image est obligatoire.");
    else if (url.length > LIMITS.url || !SAFE_URL.test(url)) fail('board.url', 'Adresse d’image invalide.');
    const ratio = typeof b.ratio === 'number' && Number.isFinite(b.ratio) && b.ratio >= 0.2 && b.ratio <= 5 ? b.ratio : null;
    if (ratio === null) fail('board.ratio', 'Proportions de l’image invalides.');
    return { kind: 'image', url, ratio: ratio ?? 1 };
  }
  fail('board.kind', 'Choisis une carte ou une image.');
  return { kind: 'map', map: 'france' };
}

/** { x, y } in 0..1, or on a map { lat, lon } inside it */
function readTarget(t: unknown, board: PinBoard): { x: number; y: number } | null {
  if (isPoint(t)) return { x: t.x, y: t.y };
  if (board.kind !== 'map' || !isRaw(t) || typeof t.lat !== 'number' || typeof t.lon !== 'number') return null;
  const p = fromLatLon(board.map, { lat: t.lat, lon: t.lon });
  return isPoint(p) ? p : null;
}

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const base = readBase(r);
  const board = readBoard(raw, r.fail);
  const opinion = r.bool('opinion', false);
  const target = readTarget(raw.target, board);
  if (!target && !opinion) r.fail('target', 'Place la bonne réponse sur la carte ou l’image.');
  const value: PinQuestion = {
    type: 'pin',
    ...base,
    board,
    target: target ?? { x: 0.5, y: 0.5 },
    radius: r.number('radius', { def: defaultRadius(board), min: 0, max: 20_000 }),
    label: r.text('label', { max: LIMITS.pinLabel, def: '' }),
  };
  if (value.radius <= 0) r.fail('radius', 'Le cercle doit avoir une taille.');
  if (opinion) value.opinion = true;
  return { value, issues };
}

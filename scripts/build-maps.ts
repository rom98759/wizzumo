/**
 * Draws the built-in maps of the pin question (web/public/maps/<id>.svg) from world-atlas
 * (Natural Earth, public domain; https://github.com/topojson/world-atlas), in the projection shared/pin.ts reads.
 *   node scripts/build-maps.ts <countries-50m.json> <countries-110m.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { MAPS, MAP_IDS, fromLatLon, mapRatio } from '../shared/pin.ts';
import type { MapId } from '../shared/quiz.ts';

type Topo = {
  transform: { scale: [number, number]; translate: [number, number] };
  arcs: [number, number][][];
  objects: { countries: { geometries: { type: string; arcs: number[][] | number[][][]; properties?: { name?: string } }[] } };
};

const WIDTH = 1000;
/** drop points closer than this to the previous one (viewBox units): Europe has many small coasts */
const MIN_STEP: Record<MapId, number> = { france: 0.9, europe: 1.8, monde: 0.9 };
const COLORS = { sea: '#cfe3ee', land: '#f1ecdc', home: '#dfe8c8', border: '#9a9278' };

function decodeArcs(t: Topo): [number, number][][] {
  const [sx, sy] = t.transform.scale;
  const [tx, ty] = t.transform.translate;
  return t.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * sx + tx, y * sy + ty] as [number, number];
    });
  });
}

/** One closed outline; longitudes kept continuous so a coast crossing ±180° does not draw a line across the map. */
function ring(arcs: [number, number][][], idx: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const i of idx) {
    const a = i >= 0 ? arcs[i]! : arcs[~i]!.slice().reverse();
    out.push(...(out.length ? a.slice(1) : a));
  }
  for (let k = 1; k < out.length; k++) {
    const prev = out[k - 1]![0];
    let lon = out[k]![0];
    while (lon - prev > 180) lon -= 360;
    while (prev - lon > 180) lon += 360;
    out[k] = [lon, out[k]![1]];
  }
  return out;
}

function draw(id: MapId, topo: Topo): string {
  const height = WIDTH / mapRatio(id);
  const arcs = decodeArcs(topo);
  const shapes: string[] = [];
  for (const g of topo.objects.countries.geometries) {
    const polys = g.type === 'Polygon' ? [g.arcs as number[][]] : g.type === 'MultiPolygon' ? (g.arcs as number[][][]) : [];
    let d = '';
    for (const poly of polys) {
      for (const r of poly) {
        const pts = ring(arcs, r).map(([lon, lat]) => {
          const p = fromLatLon(id, { lat, lon });
          return [p.x * WIDTH, p.y * height] as [number, number];
        });
        const xs = pts.map((p) => p[0]);
        const ys = pts.map((p) => p[1]);
        if (Math.max(...xs) < -50 || Math.min(...xs) > WIDTH + 50 || Math.max(...ys) < -50 || Math.min(...ys) > height + 50) continue;
        const kept: [number, number][] = [];
        for (const p of pts) {
          const last = kept[kept.length - 1];
          if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= MIN_STEP[id]) kept.push(p);
        }
        if (kept.length < 3) continue;
        d += `M${kept.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
      }
    }
    if (!d) continue;
    const home = id === 'france' && g.properties?.name === 'France';
    shapes.push(`<path d="${d}"${home ? ` fill="${COLORS.home}"` : ''}/>`);
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height.toFixed(0)}" viewBox="0 0 ${WIDTH} ${height.toFixed(1)}">`,
    `<rect width="100%" height="100%" fill="${COLORS.sea}"/>`,
    `<g fill="${COLORS.land}" stroke="${COLORS.border}" stroke-width="0.8" stroke-linejoin="round">`,
    ...shapes,
    '</g></svg>',
  ].join('\n');
}

const [detailed, coarse] = process.argv.slice(2);
if (!detailed || !coarse) throw new Error('usage: node scripts/build-maps.ts <countries-50m.json> <countries-110m.json>');
const out = path.resolve(import.meta.dirname, '../web/public/maps');
fs.mkdirSync(out, { recursive: true });
for (const id of MAP_IDS) {
  const topo = JSON.parse(fs.readFileSync(id === 'monde' ? coarse : detailed, 'utf8')) as Topo;
  const svg = draw(id, topo);
  fs.writeFileSync(path.join(out, `${id}.svg`), svg);
  console.log(`${id}.svg ${(svg.length / 1024).toFixed(0)} KB (${MAPS[id].west}…${MAPS[id].east}, ${MAPS[id].south}…${MAPS[id].north})`);
}

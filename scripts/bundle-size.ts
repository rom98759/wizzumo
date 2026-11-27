// Player bundle budget: what a phone downloads for route `/` (entry + player chunk), gzipped.
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

type Chunk = { file: string; css?: string[]; imports?: string[] };

const BUDGET = 100 * 1024;
const out = path.resolve(import.meta.dirname, '../public');
const manifestPath = path.join(out, '.vite/manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('Pas de manifeste Vite : lancez `npm run build` d’abord.');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, Chunk>;

const files = new Set<string>();
const visit = (key: string) => {
  const chunk = manifest[key];
  if (!chunk || files.has(chunk.file)) return;
  files.add(chunk.file);
  chunk.css?.forEach((c) => files.add(c));
  // only static imports: the host and remote apps are lazy and never reach a phone
  chunk.imports?.forEach(visit);
};
for (const root of ['index.html', 'src/player/PlayerApp.tsx']) {
  if (!manifest[root]) {
    console.error(`Entrée « ${root} » absente du manifeste.`);
    process.exit(1);
  }
  visit(root);
}

let total = 0;
for (const f of [...files].sort()) {
  const size = gzipSync(fs.readFileSync(path.join(out, f))).length;
  total += size;
  console.log(`${(size / 1024).toFixed(1).padStart(7)} KB  ${f}`);
}
const ok = total <= BUDGET;
console.log(`${(total / 1024).toFixed(1).padStart(7)} KB  total joueur (gzip), budget ${BUDGET / 1024} KB → ${ok ? 'OK' : 'DÉPASSÉ'}`);
process.exit(ok ? 0 : 1);

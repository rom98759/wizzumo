// Load test: plays one full game with N bots against a throwaway in-process server.
// Usage: npm run sim -- --players 200 [--teams] [--delay 0-1500]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { loadConfig } from '../server/config.ts';
import { createServer } from '../server/createServer.ts';
import { createQuizStore } from '../server/store/quizStore.ts';
import { runSimulation, SIM_QUIZ } from '../tests/sim/bots.ts';

const { values } = parseArgs({
  options: {
    players: { type: 'string', default: '100' },
    teams: { type: 'boolean', default: false },
    delay: { type: 'string', default: '0-1000' },
  },
});
const players = Number(values.players);
const [lo, hi] = values.delay.split('-').map(Number);
if (!Number.isInteger(players) || players < 1 || !Number.isFinite(lo) || !Number.isFinite(hi) || lo! > hi!) {
  console.error('usage: npm run sim -- --players <n> [--teams] [--delay <min>-<max>]');
  process.exit(2);
}

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kl-sim-'));
const created = createQuizStore(dataDir).create(SIM_QUIZ);
if (!created.ok) throw new Error('simulation quiz is invalid');
const srv = await createServer({ ...loadConfig({}), dataDir, webDir: dataDir, port: 0, publicUrl: null });

const t0 = performance.now();
try {
  const r = await runSimulation({ url: srv.url, quizId: created.quiz.id, players, mode: values.teams ? 'teams' : 'solo', answerDelayMs: [lo!, hi!] });
  const f = (n: number) => n.toFixed(1);
  console.log(`${players} bots (${values.teams ? 'équipes' : 'solo'}) : ${r.finalPhase} en ${f((performance.now() - t0) / 1000)} s`);
  console.log(`latence des réponses (ms) : p50 ${f(r.ackLatencyMs.p50)} · p95 ${f(r.ackLatencyMs.p95)} · max ${f(r.ackLatencyMs.max)}`);
  console.log(`phases : ${r.phasesSeen.join(' → ')}`);
  if (r.errors.length) console.log(`${r.errors.length} erreur(s) :\n  ${r.errors.slice(0, 20).join('\n  ')}`);
  process.exitCode = r.errors.length || r.finalPhase !== 'podium' ? 1 : 0;
} finally {
  await srv.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../../server/createServer.ts';
import { loadConfig } from '../../server/config.ts';
import { createQuizStore } from '../../server/store/quizStore.ts';
import { runSimulation, SIM_QUIZ } from './bots.ts';
import { tempDir } from '../helpers/tempDir.ts';

async function boot() {
  const dataDir = tempDir('sim');
  const created = createQuizStore(dataDir).create(SIM_QUIZ);
  assert.ok(created.ok, JSON.stringify(created));
  const cfg = { ...loadConfig({}), dataDir, webDir: dataDir, port: 0, publicUrl: null };
  const srv = await createServer(cfg);
  return { srv, quizId: created.quiz.id };
}

test('100 bots solo reach podium', async (t) => {
  const { srv, quizId } = await boot();
  t.after(srv.close);
  const r = await runSimulation({ url: srv.url, quizId, players: 100, mode: 'solo', answerDelayMs: [0, 300] });
  assert.deepEqual(r.errors, []);
  assert.equal(r.finalPhase, 'podium');
  for (const phase of ['lobby', 'answering', 'reveal', 'leaderboard', 'content', 'podium'] as const) assert.ok(r.phasesSeen.includes(phase), phase);
  assert.ok(r.ackLatencyMs.p95 < 50, `p95 ${r.ackLatencyMs.p95} ms`);
});

test('60 bots in teams reach podium', async (t) => {
  const { srv, quizId } = await boot();
  t.after(srv.close);
  const r = await runSimulation({ url: srv.url, quizId, players: 60, mode: 'teams', answerDelayMs: [0, 300] });
  assert.deepEqual(r.errors, []);
  assert.equal(r.finalPhase, 'podium');
});

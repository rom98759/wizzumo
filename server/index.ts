import os from 'node:os';
import path from 'node:path';
import { loadConfig } from './config.ts';
import { createServer } from './createServer.ts';
import { resolveJoinBase } from './http/joinUrl.ts';
import { seedExamples } from './store/seed.ts';

const cfg = loadConfig(process.env);
seedExamples(cfg.dataDir, path.resolve(import.meta.dirname, '../examples'));
const srv = await createServer(cfg);

const lan = resolveJoinBase({
  publicUrl: cfg.publicUrl,
  hostOrigin: null,
  port: srv.port,
  inDocker: cfg.inDocker,
  interfaces: os.networkInterfaces(),
});
console.log(`Kahoot Local prêt
  Animateur : ${srv.url}/host
  Admin     : ${srv.url}/admin${cfg.adminPassword ? ' (mot de passe requis)' : ' (sans mot de passe)'}
  Joueurs   : ${lan.base}${lan.certain ? '' : ' (adresse à vérifier : définir PUBLIC_URL)'}`);

let stopping = false;
const stop = async (signal: string) => {
  if (stopping) return;
  stopping = true;
  console.log(`${signal} reçu, arrêt…`);
  await srv.close();
  process.exit(0);
};
process.on('SIGINT', () => void stop('SIGINT'));
process.on('SIGTERM', () => void stop('SIGTERM'));

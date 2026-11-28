import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export type Config = {
  port: number;
  dataDir: string;
  adminPassword: string | null;
  sessionSecret: string;
  publicUrl: string | null;
  inDocker: boolean;
  webDir: string;
  /** reverse proxies in front of the server whose X-Forwarded-For can be believed */
  trustProxy: number;
};

const ROOT = path.resolve(import.meta.dirname, '..');

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const port = Number(env.PORT);
  const hops = Number(env.TRUST_PROXY);
  return {
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : 3000,
    dataDir: path.resolve(env.DATA_DIR || path.join(ROOT, 'data')),
    adminPassword: env.ADMIN_PASSWORD || null,
    // without a fixed secret, sessions simply expire when the server restarts
    sessionSecret: env.SESSION_SECRET || randomBytes(32).toString('hex'),
    publicUrl: env.PUBLIC_URL || null,
    // with the host's network (compose.lan.yaml) the real interfaces are visible: detect as outside Docker
    inDocker: fs.existsSync('/.dockerenv') && env.KL_HOST_NETWORK !== '1',
    webDir: path.resolve(env.WEB_DIR || path.join(ROOT, 'public')),
    trustProxy: env.TRUST_PROXY && Number.isInteger(hops) && hops >= 0 ? hops : 0,
  };
}

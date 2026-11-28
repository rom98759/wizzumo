import fs from 'node:fs';

/**
 * KAHOOT_PASSWORD_FILE lets the MCP client config point at a chmod 600 file
 * instead of holding the admin password in clear text.
 */
export function readConfig(
  env: Record<string, string | undefined>,
  readFile: (path: string) => string = (p) => fs.readFileSync(p, 'utf8'),
): { baseUrl: string; password: string | null } {
  const fromFile = env.KAHOOT_PASSWORD_FILE ? readFile(env.KAHOOT_PASSWORD_FILE).trim() : '';
  return {
    baseUrl: env.KAHOOT_URL || 'http://localhost:3000',
    password: env.KAHOOT_PASSWORD || fromFile || null,
  };
}

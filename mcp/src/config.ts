import fs from 'node:fs';

/**
 * WIZZUMO_PASSWORD_FILE lets the MCP client config point at a chmod 600 file
 * instead of holding the admin password in clear text. KAHOOT_* names are read too, for client configs written with them.
 */
export function readConfig(
  env: Record<string, string | undefined>,
  readFile: (path: string) => string = (p) => fs.readFileSync(p, 'utf8'),
): { baseUrl: string; password: string | null } {
  const get = (name: string) => env[`WIZZUMO_${name}`] || env[`KAHOOT_${name}`];
  const file = get('PASSWORD_FILE');
  const fromFile = file ? readFile(file).trim() : '';
  return {
    baseUrl: get('URL') || 'http://localhost:3000',
    password: get('PASSWORD') || fromFile || null,
  };
}

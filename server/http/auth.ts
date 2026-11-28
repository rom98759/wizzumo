import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Config } from '../config.ts';

const COOKIE = 'kl_session';
const MAX_AGE_S = 30 * 24 * 3600;

const sha256 = (s: string) => createHash('sha256').update(s).digest();

/** Hashing first gives equal-length buffers, so the comparison time never depends on the input. */
function sameSecret(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

export function createAuth(cfg: Config) {
  const authRequired = cfg.adminPassword !== null;
  const sign = (expires: string) => createHmac('sha256', cfg.sessionSecret).update(expires).digest('hex');

  function isAuthed(cookieHeader: string | undefined): boolean {
    const value = readCookie(cookieHeader, COOKIE);
    if (!value) return false;
    const [expires, sig] = value.split('.');
    if (!expires || !sig || !/^\d+$/.test(expires) || Number(expires) < Date.now()) return false;
    return sameSecret(sig, sign(expires));
  }

  /** `secure` when the request came over HTTPS (directly or through a trusted proxy). */
  function sessionCookie(secure = false): string {
    const expires = String(Date.now() + MAX_AGE_S * 1000);
    return `${COOKIE}=${expires}.${sign(expires)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE_S}${secure ? '; Secure' : ''}`;
  }

  const clearCookie = () => `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;

  const checkPassword = (password: unknown) =>
    !authRequired || (typeof password === 'string' && sameSecret(password, cfg.adminPassword as string));

  const allowed = (cookieHeader: string | undefined) => !authRequired || isAuthed(cookieHeader);

  const requireAdmin: RequestHandler = (req, res, next) => {
    if (allowed(req.headers.cookie)) next();
    else res.status(401).json({ error: 'auth' });
  };

  return { authRequired, isAuthed, allowed, sessionCookie, clearCookie, checkPassword, requireAdmin };
}

export type Auth = ReturnType<typeof createAuth>;

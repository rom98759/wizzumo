import type os from 'node:os';

const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|::1)$/;
const VIRTUAL_IFACE = /^(docker|br-|veth|virbr)/;

function preference(ip: string): number {
  if (ip.startsWith('192.168.')) return 0;
  if (ip.startsWith('10.')) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
  return 3;
}

function lanAddress(interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]>): string | null {
  const candidates: string[] = [];
  for (const [name, infos] of Object.entries(interfaces)) {
    if (VIRTUAL_IFACE.test(name)) continue;
    for (const i of infos ?? []) if (i.family === 'IPv4' && !i.internal) candidates.push(i.address);
  }
  candidates.sort((a, b) => preference(a) - preference(b));
  return candidates[0] ?? null;
}

/**
 * Base URL printed under the QR code. `certain: false` tells the host screen to warn that
 * phones may not reach it (typically: Docker without PUBLIC_URL, opened via localhost).
 */
export function resolveJoinBase(p: {
  publicUrl: string | null;
  hostOrigin: string | null;
  port: number;
  inDocker: boolean;
  interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]>;
}): { base: string; certain: boolean } {
  if (p.publicUrl) return { base: p.publicUrl.replace(/\/+$/, ''), certain: true };
  if (p.hostOrigin) {
    try {
      const origin = new URL(p.hostOrigin);
      if (!LOCAL_HOST.test(origin.hostname)) return { base: origin.origin, certain: true };
    } catch {
      // a malformed origin header is treated like a missing one
    }
  }
  if (!p.inDocker) {
    const ip = lanAddress(p.interfaces);
    if (ip) return { base: `http://${ip}:${p.port}`, certain: true };
  }
  return { base: `http://localhost:${p.port}`, certain: false };
}

/** An address typed on the TV: http(s) only, path kept, trailing slash dropped; null when unusable. */
export function parseJoinBase(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

const LAN_IP = /^(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;

/** A Host header (or hostname) on a private network: how a phone on the Wi-Fi reached the server. */
export function isLanHost(host: string): boolean {
  return LAN_IP.test(host.replace(/:\d+$/, ''));
}

/** This machine's Wi-Fi/Ethernet address as a base URL, when the server can see its own network cards. */
export function lanBase(interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]>, port: number, inDocker: boolean): string | null {
  if (inDocker) return null;
  const ip = lanAddress(interfaces);
  return ip ? `http://${ip}:${port}` : null;
}

/**
 * The address the launch dialog proposes, best first: the configured public URL, the address the
 * TV page itself was opened with, this machine's network card, then an address a phone used
 * (the only way to learn the PC's IP from inside Docker).
 */
export function joinSuggestion(p: { publicUrl: string | null; origin: string | null; seen: string[]; lan: string | null }): { base: string | null; candidates: string[] } {
  let fromOrigin: string | null = null;
  try {
    const o = p.origin ? new URL(p.origin) : null;
    if (o && !LOCAL_HOST.test(o.hostname)) fromOrigin = o.origin;
  } catch {
    // a malformed origin is ignored
  }
  const candidates = [...new Set([p.lan, ...p.seen].filter((x): x is string => !!x))];
  return { base: p.publicUrl?.replace(/\/+$/, '') ?? fromOrigin ?? candidates[0] ?? null, candidates };
}

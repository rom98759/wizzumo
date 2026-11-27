export type Route =
  | { name: 'player'; code: string | null }
  | { name: 'host' }
  | { name: 'remote'; code: string | null; token: string | null }
  | { name: 'notFound' };

export function parseRoute(pathname: string, search: string, hash: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { name: 'player', code: new URLSearchParams(search).get('code') };
  if (path === '/host') return { name: 'host' };
  if (path === '/host/remote') {
    // the host token travels in the hash so it never reaches server logs
    const h = new URLSearchParams(hash.replace(/^#/, ''));
    return { name: 'remote', code: h.get('code'), token: h.get('token') };
  }
  return { name: 'notFound' };
}

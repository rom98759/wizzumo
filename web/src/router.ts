import { t } from './i18n/fr.ts';

export type Route =
  | { name: 'player'; code: string | null }
  | { name: 'host'; quiz: string | null }
  | { name: 'remote'; code: string | null; token: string | null }
  | { name: 'admin'; page: AdminPage }
  | { name: 'notFound' };

export type AdminPage = { view: 'list' } | { view: 'new' } | { view: 'history' } | { view: 'games' } | { view: 'edit'; id: string };

export function parseRoute(pathname: string, search: string, hash: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { name: 'player', code: new URLSearchParams(search).get('code') };
  if (path === '/host') return { name: 'host', quiz: new URLSearchParams(search).get('quiz') };
  if (path === '/admin' || path.startsWith('/admin/')) {
    const page = adminPage(path.slice('/admin'.length));
    return page ? { name: 'admin', page } : { name: 'notFound' };
  }
  if (path === '/host/remote') {
    // the host token travels in the hash so it never reaches server logs
    const h = new URLSearchParams(hash.replace(/^#/, ''));
    return { name: 'remote', code: h.get('code'), token: h.get('token') };
  }
  return { name: 'notFound' };
}

function adminPage(rest: string): AdminPage | null {
  if (rest === '') return { view: 'list' };
  if (rest === '/new') return { view: 'new' };
  if (rest === '/history') return { view: 'history' };
  if (rest === '/games') return { view: 'games' };
  const m = /^\/quiz\/([^/]+)$/.exec(rest);
  if (!m) return null;
  try {
    return { view: 'edit', id: decodeURIComponent(m[1]!) };
  } catch {
    return null;
  }
}


/** The browser tab title: the page, then the app name, so open tabs are told apart. */
export function pageTitle(route: Route): string {
  const name = route.name === 'admin' ? t.pages[route.page.view] : t.pages[route.name];
  return t.pages.full(name);
}

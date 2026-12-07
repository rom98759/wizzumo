import { AUTO_ADVANCE_S } from '../../shared/auto.ts';
import { t } from './i18n/fr.ts';

export type Route =
  | { name: 'player'; code: string | null }
  | { name: 'host'; quiz: string | null; launch: LaunchOptions | null; join: string | null }
  | { name: 'remote'; code: string | null; token: string | null }
  | { name: 'admin'; page: AdminPage }
  | { name: 'notFound' };

/** Chosen in the "Jouer" dialog, before the game exists. */
/** `auto` = seconds each correction / standings screen waits before the game moves on alone (0 = the animator presses) */
export type LaunchOptions = { shuffle: boolean; anonymous: boolean; teams: boolean; auto: number };

/** The TV page that starts `quizId` right away with these options. */
export function launchPath(quizId: string, o: LaunchOptions, join: string | null): string {
  const b = (v: boolean) => (v ? '1' : '0');
  const base = `/host?quiz=${encodeURIComponent(quizId)}&shuffle=${b(o.shuffle)}&anonymous=${b(o.anonymous)}&teams=${b(o.teams)}&auto=${o.auto}`;
  return join ? `${base}&join=${encodeURIComponent(join)}` : base;
}

export type AdminPage = { view: 'list' } | { view: 'new' } | { view: 'history' } | { view: 'games' } | { view: 'edit'; id: string } | { view: 'played'; id: string };

export function parseRoute(pathname: string, search: string, hash: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { name: 'player', code: new URLSearchParams(search).get('code') };
  if (path === '/host') {
    const q = new URLSearchParams(search);
    const flag = (k: string) => q.get(k) === '1';
    const auto = Number(q.get('auto'));
    const launch =
      q.has('shuffle') || q.has('anonymous') || q.has('teams')
        ? { shuffle: flag('shuffle'), anonymous: flag('anonymous'), teams: flag('teams'), auto: AUTO_ADVANCE_S.includes(auto) ? auto : 0 }
        : null;
    return { name: 'host', quiz: q.get('quiz'), launch, join: q.get('join') };
  }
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
  const played = /^\/history\/([0-9a-f-]+)$/.exec(rest);
  if (played) return { view: 'played', id: played[1]! };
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

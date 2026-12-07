import { useCallback, useEffect, useState } from 'react';
import { parseRoute, type AdminPage } from '../router.ts';

export const adminPath = (page: AdminPage): string =>
  page.view === 'list' ? '/admin' : page.view === 'edit' ? `/admin/quiz/${encodeURIComponent(page.id)}` : page.view === 'played' ? `/admin/history/${page.id}` : `/admin/${page.view}`;

/** In-app navigation for the admin: history entries without reloading the page. */
export function useAdminNav(initial: AdminPage): [AdminPage, (page: AdminPage, replace?: boolean) => void] {
  const [page, setPage] = useState(initial);
  useEffect(() => {
    const onPop = () => {
      const r = parseRoute(location.pathname, location.search, location.hash);
      if (r.name === 'admin') setPage(r.page);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const go = useCallback((next: AdminPage, replace = false) => {
    history[replace ? 'replaceState' : 'pushState'](null, '', adminPath(next));
    setPage(next);
    window.scrollTo(0, 0);
  }, []);
  return [page, go];
}

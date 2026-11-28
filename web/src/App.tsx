import { Suspense, lazy, useEffect } from 'react';
import { pageTitle, parseRoute } from './router.ts';
import { t } from './i18n/fr.ts';
import { NotFound } from './ui/NotFound.tsx';

const PlayerApp = lazy(() => import('./player/PlayerApp.tsx'));
const HostApp = lazy(() => import('./host/HostApp.tsx'));
const RemoteApp = lazy(() => import('./remote/RemoteApp.tsx'));
const AdminApp = lazy(() => import('./admin/AdminApp.tsx'));

export function App() {
  const route = parseRoute(location.pathname, location.search, location.hash);
  useEffect(() => {
    document.title = pageTitle(route);
  }, [route.name]);
  return (
    <Suspense fallback={<p className="sr-only">{t.loading}</p>}>
      {route.name === 'player' && <PlayerApp initialCode={route.code} />}
      {route.name === 'host' && <HostApp quiz={route.quiz} launch={route.launch} join={route.join} />}
      {route.name === 'remote' && <RemoteApp code={route.code} token={route.token} />}
      {route.name === 'admin' && <AdminApp initial={route.page} />}
      {route.name === 'notFound' && <NotFound />}
    </Suspense>
  );
}

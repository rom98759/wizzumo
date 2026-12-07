import { useEffect } from 'react';
import { Login } from '../host/Login.tsx';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { useAccess } from '../net/useAccess.ts';
import { ModeToggle } from '../ui/ModeToggle.tsx';
import { pageTitle, type AdminPage } from '../router.ts';
import { Editor } from './Editor.tsx';
import { LiveBanner } from './LiveBanner.tsx';
import { History } from './History.tsx';
import { PlayedGame } from './PlayedGame.tsx';
import { LiveGames } from './LiveGames.tsx';
import { adminPath, useAdminNav } from './nav.ts';
import { QuizList } from './QuizList.tsx';
import s from './admin.module.css';

export default function AdminApp({ initial }: { initial: AdminPage }) {
  const [access, checkAccess] = useAccess();
  const [page, go] = useAdminNav(initial);
  useEffect(() => {
    document.title = pageTitle({ name: 'admin', page });
  }, [page]);

  if (access === 'checking') return <main className={s.center}><p className={s.muted}>{t.loading}</p></main>;
  if (access === 'offline') {
    return (
      <main className={s.center}>
        <div className={s.stack}>
          <p className={s.alert} role="alert">{t.picker.offline}</p>
          <button className="btn btn-secondary" type="button" onClick={checkAccess}>{t.picker.retry}</button>
        </div>
      </main>
    );
  }
  if (access === 'login') return <Login onDone={checkAccess} />;

  // The editor owns the whole screen; list and history share the admin header.
  if (page.view === 'new' || page.view === 'edit') {
    return <Editor key={page.view === 'edit' ? page.id : 'new'} id={page.view === 'edit' ? page.id : null} go={go} />;
  }
  const link = (target: AdminPage, label: string) => (
    <a
      href={adminPath(target)}
      className={s.navLink}
      aria-current={page.view === target.view || (target.view === 'history' && page.view === 'played') ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault();
        go(target);
      }}
    >
      {label}
    </a>
  );
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <span className={s.brand}>{ta.admin.brand}</span>
        <nav className={s.nav} aria-label={ta.admin.navLabel}>
          {link({ view: 'list' }, ta.admin.navQuizzes)}
          {link({ view: 'games' }, ta.admin.navGames)}
          {link({ view: 'history' }, ta.admin.navHistory)}
        </nav>
        <ModeToggle />
        <a className="btn btn-secondary btn-sm" href="/host">{ta.admin.toHost}</a>
      </header>
      <LiveBanner onMany={() => go({ view: 'games' })} />
      {page.view === 'list' ? <QuizList go={go} /> : page.view === 'games' ? <LiveGames /> : page.view === 'played' ? <PlayedGame key={page.id} id={page.id} go={go} /> : <History go={go} />}
    </div>
  );
}

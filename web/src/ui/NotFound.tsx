import { t } from '../i18n/fr.ts';
import s from './notFound.module.css';

export function NotFound() {
  return (
    <main className={s.page}>
      <h1 className={s.title}>{t.notFound.title}</h1>
      <p className={s.body}>{t.notFound.body}</p>
      <a className="btn btn-primary" href="/">{t.notFound.action}</a>
    </main>
  );
}

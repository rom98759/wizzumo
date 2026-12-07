import { useEffect, useState } from 'react';
import { formatPoints } from '../i18n/format.ts';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { api, type HistoryEntry } from '../net/api.ts';
import type { AdminPage } from '../router.ts';
import { adminPath } from './nav.ts';
import { gameSummary } from './quizzes.ts';
import s from './admin.module.css';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; games: HistoryEntry[] };
const date = (iso: string) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export function History({ go }: { go: (page: AdminPage) => void }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const load = () => {
    setState({ kind: 'loading' });
    void api.history().then((r) => setState(r.ok ? { kind: 'ready', games: r.data } : { kind: 'error' }));
  };
  useEffect(load, []);
  return (
    <main className={s.page}>
      <div className={s.pageHead}>
        <h1 className={s.h1}>{ta.history.title}</h1>
      </div>
      {state.kind === 'loading' && <p className={s.muted}>{t.loading}</p>}
      {state.kind === 'error' && (
        <div className={s.stack}>
          <p className={s.alert} role="alert">{ta.history.error}</p>
          <button className="btn btn-secondary" type="button" onClick={load}>{t.picker.retry}</button>
        </div>
      )}
      {state.kind === 'ready' && state.games.length === 0 && <p className={s.empty}>{ta.history.empty}</p>}
      {state.kind === 'ready' && state.games.length > 0 && (
        <div className={s.tableWrap} tabIndex={0} role="region" aria-label={ta.history.title}>
        <table className={s.table}>
          <thead>
            <tr>
              <th scope="col">{ta.history.when}</th>
              <th scope="col">{ta.history.quiz}</th>
              <th scope="col">{ta.history.mode}</th>
              <th scope="col" className={s.right}>{ta.history.players}</th>
              <th scope="col">{ta.history.winner}</th>
              <th scope="col" className={s.right}>{ta.history.score}</th>
            </tr>
          </thead>
          <tbody className="num">
            {state.games.map((g) => {
              const sum = gameSummary(g);
              return (
                <tr key={g.id}>
                  <td className={s.nowrap}>{date(g.playedAt)}</td>
                  <td>
                    <a className={s.rowLink} href={adminPath({ view: 'played', id: g.id })} aria-label={ta.history.open(g.quizTitle)} onClick={(e) => { e.preventDefault(); go({ view: 'played', id: g.id }); }}>
                      {g.quizTitle}
                    </a>
                  </td>
                  <td>{g.mode === 'teams' ? ta.history.teams : ta.history.solo}</td>
                  <td className={s.right}>{sum.players}</td>
                  <td>{sum.winner ?? '—'}</td>
                  <td className={s.right}>{sum.winner ? formatPoints(sum.score) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      )}
    </main>
  );
}

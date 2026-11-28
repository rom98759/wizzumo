import { useEffect, useState } from 'react';
import { t } from '../i18n/fr.ts';
import { api, type LiveGame } from '../net/api.ts';
import s from './admin.module.css';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; games: LiveGame[] };

/** Running games, each with a link that turns this phone into the TV's remote. */
export function LiveGames() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const load = () => {
    setState({ kind: 'loading' });
    void api.rooms().then((r) => setState(r.ok ? { kind: 'ready', games: r.data } : { kind: 'error' }));
  };
  useEffect(load, []);
  return (
    <main className={s.page}>
      <div className={s.pageHead}>
        <h1 className={s.h1}>{t.games.title}</h1>
        <button className="btn btn-secondary btn-sm" type="button" onClick={load}>{t.games.refresh}</button>
      </div>
      <p className={s.muted}>{t.games.help}</p>
      {state.kind === 'loading' && <p className={s.muted}>{t.loading}</p>}
      {state.kind === 'error' && (
        <div className={s.stack}>
          <p className={s.alert} role="alert">{t.games.error}</p>
          <button className="btn btn-secondary" type="button" onClick={load}>{t.picker.retry}</button>
        </div>
      )}
      {state.kind === 'ready' && state.games.length === 0 && <p className={s.empty}>{t.games.empty}</p>}
      {state.kind === 'ready' && state.games.length > 0 && (
        <ul className={s.games}>
          {state.games.map((g) => (
            <li key={g.code} className={s.game}>
              <div className={s.gameInfo}>
                <span className={s.gameTitle}>{g.quizTitle}</span>
                <span className={`${s.muted} num`}>
                  {t.games.code(g.code)} · {t.games.phase[g.phase] ?? t.games.phase.other} · {t.games.players(g.players)}
                </span>
              </div>
              <a className="btn btn-primary" href={g.remotePath}>{t.games.drive}</a>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

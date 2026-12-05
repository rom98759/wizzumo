import { useEffect, useState } from 'react';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { api, type LiveGame } from '../net/api.ts';
import s from './admin.module.css';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; games: LiveGame[] };

/** Running games, each with a link that turns this phone into the TV's remote. */
export function LiveGames() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [asking, setAsking] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => {
    setState({ kind: 'loading' });
    void api.rooms().then((r) => setState(r.ok ? { kind: 'ready', games: r.data } : { kind: 'error' }));
  };
  useEffect(load, []);
  async function end(code: string) {
    const r = await api.endRoom(code);
    setAsking(null);
    setFailed(!r.ok);
    load();
  }
  return (
    <main className={s.page}>
      <div className={s.pageHead}>
        <h1 className={s.h1}>{ta.games.title}</h1>
        <button className="btn btn-secondary btn-sm" type="button" onClick={load}>{ta.games.refresh}</button>
      </div>
      <p className={s.muted}>{ta.games.help}</p>
      {failed && <p className={s.alert} role="alert">{ta.games.endError}</p>}
      {state.kind === 'loading' && <p className={s.muted}>{t.loading}</p>}
      {state.kind === 'error' && (
        <div className={s.stack}>
          <p className={s.alert} role="alert">{ta.games.error}</p>
          <button className="btn btn-secondary" type="button" onClick={load}>{t.picker.retry}</button>
        </div>
      )}
      {state.kind === 'ready' && state.games.length === 0 && <p className={s.empty}>{ta.games.empty}</p>}
      {state.kind === 'ready' && state.games.length > 0 && (
        <ul className={s.games}>
          {state.games.map((g) => (
            <li key={g.code} className={s.game}>
              <div className={s.gameInfo}>
                <span className={s.gameTitle}>{g.quizTitle}</span>
                <span className={`${s.muted} num`}>
                  {ta.games.code(g.code)} · {ta.games.phase[g.phase] ?? ta.games.phase.other} · {ta.games.players(g.players)}
                </span>
              </div>
              {asking === g.code ? (
                <span className={s.gameEnd} role="group" aria-label={ta.games.endAsk}>
                  <span>{ta.games.endAsk}</span>
                  <button className="btn btn-secondary" type="button" onClick={() => setAsking(null)}>{t.remote.cancel}</button>
                  <button className="btn btn-danger" type="button" onClick={() => void end(g.code)}>{ta.games.endConfirm}</button>
                </span>
              ) : (
                <>
                  <button className="btn btn-secondary" type="button" onClick={() => setAsking(g.code)}>{ta.games.end}</button>
                  <a className="btn btn-primary" href={g.remotePath}>{ta.games.drive}</a>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

import { useEffect, useState } from 'react';
import { ta } from '../i18n/frAdmin.ts';
import { api, type LiveGame } from '../net/api.ts';
import s from './admin.module.css';

const EVERY_MS = 5000;

/**
 * Shown on every admin page while a game runs, so the phone becomes a remote in one tap
 * instead of hunting for it in "Parties en cours".
 */
export function LiveBanner({ onMany }: { onMany: () => void }) {
  const [games, setGames] = useState<LiveGame[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => void api.rooms().then((r) => alive && r.ok && setGames(r.data.filter((g) => g.phase !== 'podium')));
    load();
    const id = window.setInterval(load, EVERY_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  const [one] = games;
  if (!one) return null;
  return (
    <div className={s.liveBanner} role="status">
      <span className={s.liveDot} aria-hidden="true" />
      <span className={s.liveText}>
        {games.length === 1 ? ta.live.one(one.quizTitle, ta.games.players(one.players)) : ta.live.many(games.length)}
      </span>
      {games.length === 1 ? (
        <a className="btn btn-primary btn-sm" href={one.remotePath}>{ta.live.drive}</a>
      ) : (
        <button className="btn btn-primary btn-sm" type="button" onClick={onMany}>{ta.live.choose}</button>
      )}
    </div>
  );
}

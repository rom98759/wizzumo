import type { TeamEntry, PlayerEntry } from '../../../shared/protocol.ts';
import { avatarText } from '../../../shared/dressed.ts';
import { t } from '../i18n/fr.ts';
import type { KClient } from '../net/client.ts';
import s from './host.module.css';

const MAX_TEAMS = 12;

export function TeamsPanel({ teams, players, socket }: { teams: TeamEntry[]; players: PlayerEntry[]; socket: KClient }) {
  return (
    <section className={s.teams} aria-labelledby="teams-title">
      <div className={s.teamsHead}>
        <h2 id="teams-title" className={s.h2}>{t.teams.title}</h2>
        <button className="btn btn-secondary" type="button" disabled={teams.length >= MAX_TEAMS} onClick={() => socket.emit('host:team:create', {})}>{t.teams.add}</button>
        <button className="btn btn-secondary" type="button" disabled={players.length === 0} onClick={() => socket.emit('host:team:shuffle', {})}>{t.teams.shuffle}</button>
      </div>
      {teams.length === 0 && <p className={s.muted}>{t.teams.empty}</p>}
      <ul className={s.teamGrid}>
        {teams.map((team) => {
          const members = players.filter((p) => p.teamId === team.id);
          return (
            <li key={team.id}>
              <div className={s.teamTop}>
                <span className={s.teamDot} style={{ background: team.color }} aria-hidden="true" />
                <strong>{team.name}</strong>
                <button className="btn btn-ghost" type="button" aria-label={t.teams.remove(team.name)} onClick={() => socket.emit('host:team:delete', { teamId: team.id })}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
                </button>
              </div>
              <p className={s.muted}>{members.length ? members.map((m) => `${avatarText(m.avatar)} ${m.name}`).join(' · ') : t.teams.noMembers}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

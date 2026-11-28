import { useState, type FormEvent } from 'react';
import type { PlayerView } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { emitAck, type KClient } from '../net/client.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Field } from '../ui/Field.tsx';
import { Phone } from './Phone.tsx';
import s from './player.module.css';
import { Shape, ansVars } from '../ui/Shape.tsx';

type LobbyView = Extract<PlayerView, { phase: 'lobby' }>;

export function Lobby({ view, socket, compact, onToggleCompact }: { view: LobbyView; socket: KClient; compact: boolean; onToggleCompact: () => void }) {
  const [teamName, setTeamName] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { me } = view;

  async function createTeam(e: FormEvent) {
    e.preventDefault();
    if (!teamName.trim()) return setError(t.lobby.teamErrors.name);
    setBusy(true);
    const r = await emitAck(socket, 'player:team:create', { name: teamName.trim() });
    setBusy(false);
    if (!r.ok) return setError(t.lobby.teamErrors[r.error as keyof typeof t.lobby.teamErrors] ?? t.lobby.teamErrors.generic);
    setTeamName('');
    setError(undefined);
  }

  return (
    <Phone me={me}>
      <div className={s.hello}>
        <Avatar emoji={me.avatar} size="xl" />
        <h1 className={s.title}>{t.lobby.inGame}</h1>
        <p className={s.hint}>{t.lobby.watchScreen} <span className="num">{t.lobby.players(view.playerCount)}</span></p>
      </div>
      {/* Two plain choices instead of a checkbox nobody understood */}
      <fieldset className={s.pref}>
        <legend>{t.lobby.displayTitle}</legend>
        <label>
          <input type="radio" name="display" checked={!compact} onChange={() => compact && onToggleCompact()} />
          <span>{t.lobby.displayFull}<small>{t.lobby.displayFullHelp}</small></span>
        </label>
        <label>
          <input type="radio" name="display" checked={compact} onChange={() => !compact && onToggleCompact()} />
          <span>{t.lobby.displayShapes}<small>{t.lobby.displayShapesHelp}</small></span>
        </label>
      </fieldset>
      <DisplayPreview compact={compact} />
      {view.mode === 'teams' && (
        <section className={s.teams} aria-labelledby="teams-title">
          <h2 id="teams-title" className={s.kind}>{t.lobby.teams}</h2>
          {view.teams.length === 0 && <p className={s.hint}>{t.lobby.noTeams}</p>}
          <ul className={s.teamList}>
            {view.teams.map((team) => {
              const mine = team.id === me.teamId;
              return (
                <li key={team.id} className={mine ? s.teamMine : undefined}>
                  <span className={s.teamDot} style={{ background: team.color }} aria-hidden="true" />
                  <span className={s.teamName}>{team.name}<small className="num">{t.lobby.members(team.members)}</small></span>
                  {mine ? (
                    <span className={s.teamJoined}>{t.lobby.joined}</span>
                  ) : (
                    <button className="btn btn-secondary" type="button" onClick={() => socket.emit('player:team:join', { teamId: team.id })}>{t.lobby.join}</button>
                  )}
                </li>
              );
            })}
          </ul>
          <form className={s.newTeam} onSubmit={createTeam} noValidate>
            <Field label={t.lobby.newTeamName} error={error} maxLength={30} value={teamName} onChange={(e) => setTeamName(e.target.value)} />
            <button className="btn btn-secondary" type="submit" aria-busy={busy}>{t.lobby.create}</button>
          </form>
        </section>
      )}
    </Phone>
  );
}

/** A miniature of the answer screen, so the choice above is seen rather than guessed. */
function DisplayPreview({ compact }: { compact: boolean }) {
  const p = t.lobby.preview;
  return (
    <figure className={s.preview} aria-label={compact ? t.lobby.displayShapes : t.lobby.displayFull}>
      {!compact && <p className={s.previewQ}>{p.question}</p>}
      <div className={`${s.previewTiles} ${compact ? s.previewBig : ''}`} aria-hidden="true">
        {p.options.map((o, i) => (
          <span key={o} className={s.previewTile} style={ansVars(i)}>
            <Shape index={i} className={s.previewShape} />
            {!compact && <span>{o}</span>}
          </span>
        ))}
      </div>
      <figcaption className={s.previewCaption}>{p.caption}</figcaption>
    </figure>
  );
}

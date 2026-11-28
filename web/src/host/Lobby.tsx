import { useState, type FormEvent } from 'react';
import type { HostView, JoinInfo } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { emitAck, type KClient } from '../net/client.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Field } from '../ui/Field.tsx';
import { nextLabel } from './keys.ts';
import s from './host.module.css';
import { TeamsPanel } from './TeamsPanel.tsx';
import { rememberJoinBase } from './joinBase.ts';

type LobbyView = Extract<HostView, { phase: 'lobby' }>;

const spacedCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;
const displayUrl = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/\?code=\d+$/, '');

export function Lobby({ view, join, socket, onJoinInfo, onNext }: {
  view: LobbyView;
  join: JoinInfo;
  socket: KClient;
  onJoinInfo: (j: JoinInfo) => void;
  onNext: () => void;
}) {
  const [kickId, setKickId] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState(false);
  const { players } = view;
  const kicked = players.find((p) => p.id === kickId);

  return (
    <main className={s.lobby}>
      <h1 className={s.lobbyTitle}>{view.quizTitle}</h1>
      <div className={s.join}>
        <img className={s.qr} src={join.qr} alt={t.lobby.qrAlt} />
        <p className={s.joinUrl}>{t.lobby.goTo(displayUrl(join.joinUrl))}</p>
        <p className={`${s.joinCode} num`} aria-label={t.lobby.codeLabel(view.code)}>{spacedCode(view.code)}</p>
        {!editUrl && (
          <p className={s.warn}>
            {!join.joinUrlCertain && <>{t.lobby.urlUncertain}{' '}</>}
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditUrl(true)}>{join.joinUrlCertain ? t.lobby.editUrl : t.lobby.fixUrl}</button>
          </p>
        )}
        {editUrl && <JoinBaseForm socket={socket} initial={join.joinUrl.replace(/\/\?code=\d+$/, '')} onDone={(j) => { if (j) onJoinInfo(j); setEditUrl(false); }} />}
      </div>

      <div className={s.right}>
        {players.length === 0 ? (
          <p className={s.emptyHint}>{t.lobby.empty}</p>
        ) : (
          <ul className={s.players} aria-label={t.lobby.playersLabel}>
            {players.map((p) => (
              <li key={p.id}>
                <button className={s.chip} type="button" aria-label={t.lobby.kickAsk(p.name)} aria-pressed={p.id === kickId} onClick={() => setKickId(p.id === kickId ? null : p.id)}>
                  <Avatar emoji={p.avatar} size="md" />
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        {kicked && (
          <div className={s.confirm} role="group" aria-label={t.lobby.kickAsk(kicked.name)}>
            <span>{t.lobby.kickAsk(kicked.name)}</span>
            <button className="btn btn-secondary" type="button" onClick={() => setKickId(null)}>{t.lobby.cancel}</button>
            <button className="btn btn-danger" type="button" onClick={() => { socket.emit('host:kick', { playerId: kicked.id }); setKickId(null); }}>{t.lobby.kick}</button>
          </div>
        )}
        {view.mode === 'teams' && <TeamsPanel teams={view.teams} players={players} socket={socket} />}
      </div>

      <div className={s.lobbyBar}>
        <span className={`${s.count} num`}>{t.lobby.players(players.length)}</span>
        <div className={s.settings}>
          <label className={s.switch}>
            <input type="checkbox" checked={view.shuffleQuestions} onChange={(e) => socket.emit('host:settings', { shuffleQuestions: e.target.checked })} />
            {t.lobby.shuffle}
          </label>
          <label className={s.switch}>
            <input type="checkbox" checked={view.showLeaderboard} onChange={(e) => socket.emit('host:settings', { leaderboard: e.target.checked })} />
            {t.lobby.leaderboard}
          </label>
        </div>
        <button className="btn btn-secondary btn-lg" type="button" onClick={() => socket.emit('host:settings', { mode: view.mode === 'teams' ? 'solo' : 'teams' })}>
          {view.mode === 'teams' ? t.lobby.solo : t.lobby.teamsMode}
        </button>
        <button className="btn btn-primary btn-lg" type="button" disabled={players.length === 0} onClick={onNext}>{nextLabel('lobby')}</button>
      </div>
    </main>
  );
}

function JoinBaseForm({ socket, initial, onDone }: { socket: KClient; initial: string; onDone: (j: JoinInfo | null) => void }) {
  const [base, setBase] = useState(initial);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await emitAck(socket, 'host:setJoinBase', { base });
    setBusy(false);
    if (!r.ok) return setError(t.lobby.urlInvalid);
    rememberJoinBase(localStorage, base.trim());
    onDone(r);
  }
  async function automatic() {
    const r = await emitAck(socket, 'host:setJoinBase', { base: '' });
    if (!r.ok) return setError(t.lobby.urlInvalid);
    rememberJoinBase(localStorage, null);
    onDone(r);
  }
  return (
    <form className={s.stack} onSubmit={submit} noValidate>
      <Field label={t.lobby.urlLabel} help={t.lobby.urlHelp} error={error} inputMode="url" value={base} onChange={(e) => setBase(e.target.value)} />
      <div className={s.row}>
        <button className="btn btn-secondary" type="button" onClick={() => onDone(null)}>{t.lobby.cancel}</button>
        <button className="btn btn-ghost" type="button" onClick={() => void automatic()}>{t.lobby.autoUrl}</button>
        <button className="btn btn-primary" type="submit" aria-busy={busy}>{t.lobby.saveUrl}</button>
      </div>
    </form>
  );
}

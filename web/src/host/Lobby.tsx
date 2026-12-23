import { useState, type FormEvent } from 'react';
import type { HostView, JoinInfo } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';
import { emitAck, type KClient } from '../net/client.ts';
import { isDoodle } from '../../../shared/doodle.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Field } from '../ui/Field.tsx';
import { nextLabel } from './keys.ts';
import s from './host.module.css';
import { TeamsPanel } from './TeamsPanel.tsx';
import { rememberJoinBase } from './joinBase.ts';
import { toggleFullscreen } from './fullscreen.ts';
import { SoundIcon } from '../ui/SoundIcon.tsx';
import { EndGame } from './EndGame.tsx';
import { MusicControls } from './MusicControls.tsx';
import { QrCode } from './QrCode.tsx';
import { QR_SHAPES, QR_SHAPE_KEY, savedQrShape, type QrShape } from './qr.ts';

type LobbyView = Extract<HostView, { phase: 'lobby' }>;

const spacedCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;
const displayUrl = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/\?code=\d+$/, '');

export function Lobby({ view, join, socket, onJoinInfo, onNext, audible }: {
  view: LobbyView;
  join: JoinInfo;
  socket: KClient;
  onJoinInfo: (j: JoinInfo) => void;
  onNext: () => void;
  audible: boolean;
}) {
  const [settings, setSettings] = useState(false);
  const [shape, setShapeState] = useState<QrShape>(() => savedQrShape(localStorage.getItem(QR_SHAPE_KEY)));
  const setShape = (v: QrShape) => {
    setShapeState(v);
    localStorage.setItem(QR_SHAPE_KEY, v);
  };
  const { players } = view;
  // newest first: whoever just joined sees their name at the top
  const newestFirst = [...players].reverse();

  return (
    <main className={s.lobby}>
      <h1 className={s.lobbyTitle}>{view.quizTitle}</h1>
      <div className={s.join}>
        <QrCode qr={join.qr} shape={shape} label={t.lobby.qrAlt} />
        <p className={s.joinUrl}>{t.lobby.goTo(displayUrl(join.joinUrl))}</p>
        <p className={`${s.joinCode} num`} aria-label={t.lobby.codeLabel(view.code)}>{spacedCode(view.code)}</p>
      </div>

      <section className={s.right} aria-labelledby="players-title">
        <h2 id="players-title" className={s.playersTitle}>
          {t.lobby.playersLabel} <span className="num">{players.length}</span>
        </h2>
        {players.length === 0 ? (
          <p className={s.emptyHint}>{t.lobby.empty}</p>
        ) : (
          <ul className={s.players}>
            {newestFirst.map((p) => (
              <li key={p.id} className={s.chip}>
                <Avatar emoji={p.avatar} size="md" color={p.color} />
                <span className={s.chipName}>{p.name}</span>
                {isDoodle(p.avatar) && (
                  <button className={s.chipX} type="button" aria-label={t.lobby.resetAvatar(p.name)} title={t.lobby.resetAvatar(p.name)} onClick={() => socket.emit('host:avatar:reset', { playerId: p.id }, () => {})}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" /></svg>
                  </button>
                )}
                <button className={s.chipX} type="button" aria-label={t.lobby.kickNow(p.name)} title={t.lobby.kickNow(p.name)} onClick={() => socket.emit('host:kick', { playerId: p.id })}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        {view.mode === 'teams' && <TeamsPanel teams={view.teams} players={players} socket={socket} />}
      </section>

      <div className={s.lobbyBar}>
        <div className={s.tools}>
          {/* teams and order can still be chosen once the game is open, as long as it has not started */}
          <button className={`btn btn-secondary btn-sm ${s.toggle}`} type="button" aria-pressed={view.mode === 'teams'} title={t.lobby.teamsHelp} onClick={() => socket.emit('host:settings', { mode: view.mode === 'teams' ? 'solo' : 'teams' })}>
            {t.lobby.teamsOn}
          </button>
          <button className={`btn btn-secondary btn-sm ${s.toggle}`} type="button" aria-pressed={view.shuffleQuestions} title={`${t.launch.shuffle}. ${t.launch.shuffleHelp}`} onClick={() => socket.emit('host:settings', { shuffleQuestions: !view.shuffleQuestions })}>
            {t.lobby.shuffleOn}
          </button>
          <button
            className={`btn btn-ghost btn-icon ${s.gear}`}
            type="button"
            aria-expanded={settings}
            aria-label={join.joinUrlCertain ? t.lobby.settings : t.lobby.settingsCheck}
            title={join.joinUrlCertain ? t.lobby.settings : t.lobby.settingsCheck}
            data-alert={!join.joinUrlCertain}
            onClick={() => setSettings(!settings)}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          </button>
          <button className="btn btn-ghost btn-icon" type="button" aria-label={view.muted ? t.tv.unmute : t.tv.mute} title={view.muted ? t.tv.unmute : t.tv.mute} onClick={() => socket.emit('host:settings', { muted: !view.muted })}>
            <SoundIcon muted={view.muted} size={22} />
          </button>
          <button className="btn btn-ghost btn-icon" type="button" aria-label={t.tv.fullscreen} title={t.tv.fullscreen} onClick={() => toggleFullscreen()}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
            </svg>
          </button>
          <MusicControls view={view} socket={socket} audible={audible} />
          <EndGame socket={socket} />
          {settings && (
            <div className={s.popover} role="dialog" aria-label={t.lobby.urlLabel} onKeyDown={(e) => e.key === 'Escape' && setSettings(false)}>
              {!join.joinUrlCertain && <p className={s.muted}>{t.lobby.urlUncertain}</p>}
              <JoinBaseForm socket={socket} initial={join.joinUrl.replace(/\/\?code=\d+$/, '')} onDone={(j) => { if (j) onJoinInfo(j); setSettings(false); }} />
              <div role="group" aria-label={t.lobby.qrShape}>
                <p className={s.muted}>{t.lobby.qrShape}</p>
                <div className={s.qrShapes}>
                  {QR_SHAPES.map((v) => (
                    <button key={v} className="btn btn-secondary btn-sm" type="button" aria-pressed={shape === v} onClick={() => setShape(v)}>{t.lobby.qrShapes[v]}</button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className={s.launch}>
          {players.length === 0 && <span className={s.muted} id="need-players">{t.lobby.needPlayers}</span>}
          <button className="btn btn-primary btn-lg" type="button" disabled={players.length === 0} aria-describedby={players.length === 0 ? 'need-players' : undefined} onClick={onNext}>{nextLabel('lobby')}</button>
        </div>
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
      <Field label={t.lobby.urlLabel} help={t.lobby.urlHelp} error={error} inputMode="url" value={base} autoFocus onChange={(e) => setBase(e.target.value)} />
      <div className={s.row}>
        <button className="btn btn-secondary" type="button" onClick={() => onDone(null)}>{t.lobby.cancel}</button>
        <button className="btn btn-ghost" type="button" onClick={() => void automatic()}>{t.lobby.autoUrl}</button>
        <button className="btn btn-primary" type="submit" aria-busy={busy}>{t.lobby.saveUrl}</button>
      </div>
    </form>
  );
}

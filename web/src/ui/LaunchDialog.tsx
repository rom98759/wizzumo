import { useEffect, useRef, useState, type FormEvent } from 'react';
import { t } from '../i18n/fr.ts';
import type { LaunchOptions } from '../router.ts';
import { api } from '../net/api.ts';
import { rememberJoinBase, savedJoinBase } from '../host/joinBase.ts';
import { readLaunch, saveLaunch } from './launch.ts';
import { AUTO_ADVANCE_S } from '../../../shared/auto.ts';
import { otherScreens } from '../host/localScreens.ts';
import s from './launch.module.css';

/**
 * Game options asked once, before the game exists, so the TV lobby only shows what the players
 * need (QR code, code, names). Opens as a modal; the last choice is offered again next time.
 */
export function LaunchDialog({ quizTitle, onLaunch, onClose, offerScreens = false }: {
  quizTitle: string;
  /** `screen` is the waiting TV picked, null for this device; a returned message is shown as an error */
  onLaunch: (o: LaunchOptions, join: string | null, screen: string | null) => Promise<string | null> | void;
  onClose: () => void;
  /** from the admin: offer the TVs waiting on /host (not on the TV itself) */
  offerScreens?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [o, setO] = useState<LaunchOptions>(() => readLaunch(localStorage));
  // The players' address: the one corrected on this device before, else what the server proposes.
  const [join, setJoin] = useState(() => savedJoinBase(localStorage) ?? '');
  const [candidates, setCandidates] = useState<string[]>([]);
  const [joinError, setJoinError] = useState(false);
  const [screens, setScreens] = useState<string[]>([]);
  // which button sent the form: this device (null) or a waiting TV
  const target = useRef<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    void api.network().then((r) => {
      if (!r.ok) return;
      setCandidates(r.data.candidates);
      setJoin((v) => v || r.data.base || '');
    });
    if (offerScreens) {
      void api.screens().then((r) => {
        if (!r.ok) return;
        setScreens(otherScreens(r.data.map((x) => x.label), localStorage));
      });
    }
  }, [offerScreens]);
  const set = (k: keyof LaunchOptions) => (e: { target: { checked: boolean } }) => setO({ ...o, [k]: e.target.checked });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const typed = join.trim();
    if (typed && !/^https?:\/\/[^\s/]+/i.test(typed)) return setJoinError(true);
    saveLaunch(localStorage, o);
    rememberJoinBase(localStorage, typed || null);
    setBusy(true);
    setFailed(null);
    const error = await onLaunch(o, typed || null, target.current);
    setBusy(false);
    if (error) setFailed(error);
  };
  return (
    <dialog ref={dialog} className={s.dialog} aria-labelledby="launch-title" onClose={onClose}>
      <form className={s.form} onSubmit={submit}>
        <h2 id="launch-title" className={s.title}>{t.launch.title(quizTitle)}</h2>
        <Option checked={o.shuffle} onChange={set('shuffle')} label={t.launch.shuffle} help={t.launch.shuffleHelp} />
        <Option checked={o.anonymous} onChange={set('anonymous')} label={t.launch.anonymous} help={t.launch.anonymousHelp} />
        <Option checked={o.teams} onChange={set('teams')} label={t.launch.teams} help={t.launch.teamsHelp} />
        <fieldset className={s.auto}>
          <legend className={s.label}>{t.launch.auto}</legend>
          <div className={s.pills}>
            {AUTO_ADVANCE_S.map((n) => (
              <label key={n} className={s.pill}>
                <input type="radio" name="auto" checked={o.auto === n} onChange={() => setO({ ...o, auto: n })} />
                <span>{t.launch.autoChoices[n]}</span>
              </label>
            ))}
          </div>
          <span className={s.help}>{t.launch.autoHelp}</span>
        </fieldset>
        <div className={s.address}>
          <label className={s.label} htmlFor="launch-join">{t.launch.address}</label>
          <input
            id="launch-join"
            className={s.input}
            inputMode="url"
            placeholder={t.launch.addressPlaceholder}
            value={join}
            aria-invalid={joinError}
            aria-describedby="launch-join-help"
            onChange={(e) => {
              setJoin(e.target.value);
              setJoinError(false);
            }}
          />
          <span id="launch-join-help" className={joinError ? s.error : s.help}>{joinError ? t.launch.addressInvalid : t.launch.addressHelp}</span>
          {candidates.filter((c) => c !== join.trim()).length > 0 && (
            <div className={s.chips}>
              {candidates.filter((c) => c !== join.trim()).map((c) => (
                <button key={c} className="btn btn-secondary btn-sm" type="button" onClick={() => setJoin(c)}>{t.launch.useAddress(c.replace(/^https?:\/\//, ''))}</button>
              ))}
            </div>
          )}
        </div>
        {failed && <p className={s.error} role="alert">{failed}</p>}
        <div className={s.actions}>
          <button className="btn btn-ghost" type="button" onClick={() => dialog.current?.close()}>{t.launch.cancel}</button>
          <button className="btn btn-primary btn-lg" type="submit" autoFocus aria-busy={busy} disabled={busy} onClick={() => (target.current = null)}>{t.launch.go}</button>
        </div>
        {/* a TV of another device waiting on /host: secondary, most evenings the game opens right here */}
        {screens.length > 0 && (
          <div className={s.elsewhere}>
            <span className={s.help}>{t.launch.otherTv}</span>
            {screens.map((label) => (
              <button key={label} className={`btn btn-ghost btn-sm ${s.tvLink}`} type="submit" disabled={busy} onClick={() => (target.current = label)}>
                {t.launch.goScreen(label)}
              </button>
            ))}
          </div>
        )}
      </form>
    </dialog>
  );
}

function Option({ checked, onChange, label, help }: { checked: boolean; onChange: (e: { target: { checked: boolean } }) => void; label: string; help: string }) {
  return (
    <label className={s.option}>
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>
        <span className={s.label}>{label}</span>
        <span className={s.help}>{help}</span>
      </span>
    </label>
  );
}

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { t } from '../i18n/fr.ts';
import type { LaunchOptions } from '../router.ts';
import { readLaunch, saveLaunch } from './launch.ts';
import s from './launch.module.css';

/**
 * Game options asked once, before the game exists, so the TV lobby only shows what the players
 * need (QR code, code, names). Opens as a modal; the last choice is offered again next time.
 */
export function LaunchDialog({ quizTitle, onLaunch, onClose }: { quizTitle: string; onLaunch: (o: LaunchOptions) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [o, setO] = useState<LaunchOptions>(() => readLaunch(localStorage));
  useEffect(() => dialog.current?.showModal(), []);
  const set = (k: keyof LaunchOptions) => (e: { target: { checked: boolean } }) => setO({ ...o, [k]: e.target.checked });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    saveLaunch(localStorage, o);
    onLaunch(o);
  };
  return (
    <dialog ref={dialog} className={s.dialog} aria-labelledby="launch-title" onClose={onClose}>
      <form className={s.form} onSubmit={submit}>
        <h2 id="launch-title" className={s.title}>{t.launch.title(quizTitle)}</h2>
        <Option checked={o.shuffle} onChange={set('shuffle')} label={t.launch.shuffle} help={t.launch.shuffleHelp} />
        <Option checked={o.anonymous} onChange={set('anonymous')} label={t.launch.anonymous} help={t.launch.anonymousHelp} />
        <Option checked={o.teams} onChange={set('teams')} label={t.launch.teams} help={t.launch.teamsHelp} />
        <div className={s.actions}>
          <button className="btn btn-ghost" type="button" onClick={() => dialog.current?.close()}>{t.launch.cancel}</button>
          <button className="btn btn-primary btn-lg" type="submit" autoFocus>{t.launch.go}</button>
        </div>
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

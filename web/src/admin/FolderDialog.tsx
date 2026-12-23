import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ta } from '../i18n/frAdmin.ts';
import { cleanFolder, FOLDER_MAX } from '../../../shared/folders.ts';
import { TextField } from './form.tsx';
import l from '../ui/launch.module.css';

/** Where a quiz is filed: one tap on a folder that exists, or a new name. */
export function FolderDialog({ quizTitle, current, folders, onPick, onClose }: {
  quizTitle: string;
  current: string | null;
  folders: string[];
  /** a returned message is shown as an error */
  onPick: (folder: string | null) => Promise<string | null>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const pick = async (folder: string | null) => {
    setBusy(true);
    setFailed(null);
    const error = await onPick(folder);
    setBusy(false);
    if (error) setFailed(error);
  };
  const typed = cleanFolder(name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed) void pick(typed);
  };
  return (
    <dialog ref={dialog} className={l.dialog} aria-labelledby="folder-title" onClose={onClose}>
      <form className={l.form} onSubmit={submit}>
        <h2 id="folder-title" className={l.title}>{ta.folders.title(quizTitle)}</h2>
        {folders.length > 0 && (
          <div className={l.pills} role="group" aria-label={ta.folders.existing}>
            {folders.map((f) => (
              <button key={f} className="btn btn-secondary" type="button" aria-pressed={f === current} disabled={busy} onClick={() => void pick(f)}>{f}</button>
            ))}
          </div>
        )}
        <TextField label={ta.folders.create} placeholder={ta.folders.placeholder} value={name} maxLength={FOLDER_MAX} onChange={setName} name="folder" />
        {failed && <p className={l.error} role="alert">{failed}</p>}
        <div className={l.actions}>
          {current !== null && <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => void pick(null)}>{ta.folders.remove}</button>}
          <button className="btn btn-ghost" type="button" onClick={() => dialog.current?.close()}>{ta.folders.cancel}</button>
          <button className="btn btn-primary" type="submit" aria-busy={busy} disabled={busy || !typed}>{ta.folders.confirm}</button>
        </div>
      </form>
    </dialog>
  );
}

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { Media } from '../../../shared/quiz.ts';
import { t } from '../i18n/fr.ts';
import { api, type MediaItem } from '../net/api.ts';
import { TextField } from './form.tsx';
import { imageUrl, uploadError } from './quizzes.ts';
import s from './editor.module.css';

/** Image of the current slide in the settings column: preview, change, remove. */
export function ImageField({ media, onChange }: { media: Media; onChange: (m: Media) => void }) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [media?.url]);
  return (
    <div className={s.field}>
      <span className={s.label}>{t.editor.image}</span>
      {media && (broken ? (
        <p className={s.err}>{t.media.broken}</p>
      ) : (
        <img className={s.preview} src={media.url} alt="" onError={() => setBroken(true)} />
      ))}
      <div className={s.inlineBtns}>
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => setOpen(true)}>{media ? t.media.change : t.media.choose}</button>
        {media && <button className="btn btn-ghost btn-sm" type="button" onClick={() => onChange(null)}>{t.media.remove}</button>}
      </div>
      {open && (
        <MediaPicker
          onClose={() => setOpen(false)}
          onPick={(url) => {
            onChange({ type: 'image', url });
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

type Library = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; items: MediaItem[] };

export function MediaPicker({ onPick, onClose }: { onPick: (url: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [library, setLibrary] = useState<Library>({ kind: 'loading' });
  const [url, setUrl] = useState('');
  const [urlError, setUrlError] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string>();
  const [libNote, setLibNote] = useState<{ ok: boolean; text: string } | null>(null);

  const load = () => {
    setLibrary({ kind: 'loading' });
    void api.media().then((r) => setLibrary(r.ok ? { kind: 'ready', items: r.data } : { kind: 'error' }));
  };
  useEffect(() => {
    dialog.current?.showModal();
    load();
  }, []);

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setUploadErr(undefined);
    setUploading(true);
    const r = await api.upload(f);
    setUploading(false);
    if (r.ok) onPick(r.data.url);
    else setUploadErr(uploadError(r.status));
  };

  // An image still shown by a quiz is not deleted: the author is told which quizzes use it.
  const remove = async (m: MediaItem) => {
    if (m.usedBy.length > 0) return setLibNote({ ok: false, text: t.media.inUse(m.usedBy) });
    const r = await api.deleteMedia(m.url);
    if (!r.ok) return setLibNote({ ok: false, text: uploadError(r.status) });
    setLibNote({ ok: true, text: t.media.deleted });
    if (library.kind === 'ready') setLibrary({ kind: 'ready', items: library.items.filter((x) => x.url !== m.url) });
  };

  const useUrl = (e: FormEvent) => {
    e.preventDefault();
    const ok = imageUrl(url);
    if (!ok) return setUrlError(t.media.badUrl);
    onPick(ok);
  };

  return (
    <dialog ref={dialog} className={s.dialog} aria-labelledby="media-title" onClose={onClose}>
      <div className={s.dialogHead}>
        <h2 id="media-title" className={s.dialogTitle}>{t.media.title}</h2>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => dialog.current?.close()}>{t.media.close}</button>
      </div>

      <section className={s.dialogPart}>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => void upload(e)} />
        <button className="btn btn-primary" type="button" aria-busy={uploading} onClick={() => file.current?.click()}>{t.media.upload}</button>
        {uploadErr ? <p className={s.err} role="alert">{uploadErr}</p> : <p className={s.help}>{t.media.uploadHelp}</p>}
      </section>

      <form className={s.dialogPart} onSubmit={useUrl} noValidate>
        <TextField label={t.media.url} placeholder={t.media.urlPlaceholder} value={url} error={urlError} onChange={(v) => { setUrl(v); setUrlError(undefined); }} />
        <button className="btn btn-secondary btn-sm" type="submit">{t.media.useUrl}</button>
      </form>

      <section className={s.dialogPart}>
        <h3 className={s.label}>{t.media.library}</h3>
        {libNote && <p className={libNote.ok ? s.help : s.err} role={libNote.ok ? 'status' : 'alert'}>{libNote.text}</p>}
        {library.kind === 'loading' && <p className={s.help}>{t.loading}</p>}
        {library.kind === 'error' && (
          <div className={s.inlineBtns}>
            <p className={s.err} role="alert">{t.media.libraryError}</p>
            <button className="btn btn-secondary btn-sm" type="button" onClick={load}>{t.picker.retry}</button>
          </div>
        )}
        {library.kind === 'ready' && library.items.length === 0 && <p className={s.help}>{t.media.libraryEmpty}</p>}
        {library.kind === 'ready' && library.items.length > 0 && (
          <ul className={s.library}>
            {library.items.map((m) => (
              <li key={m.url} className={s.libraryCell}>
                <button className={s.libraryItem} type="button" aria-label={t.media.pick} onClick={() => onPick(m.url)}>
                  <img src={m.url} alt="" loading="lazy" />
                </button>
                <button className={s.libraryDelete} type="button" aria-label={t.media.deleteImage} title={t.media.deleteImage} onClick={() => void remove(m)}>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </dialog>
  );
}

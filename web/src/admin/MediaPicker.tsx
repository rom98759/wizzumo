import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { MEDIA_PLACES, guessMediaType, youtubeId, youtubeThumb, type MediaType } from '../../../shared/media.ts';
import type { Media } from '../../../shared/quiz.ts';
import { LIMITS } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { api, type MediaItem } from '../net/api.ts';
import { NumberField, TextField } from './form.tsx';
import { imageUrl, uploadError } from './quizzes.ts';
import { Pills } from './SettingsPanel.tsx';
import s from './editor.module.css';

export type Picked = { type: MediaType; url: string };

const ACCEPT = 'image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,audio/mpeg,audio/ogg,audio/wav,audio/mp4,audio/x-m4a,.mp3,.m4a';

/** A newly picked media keeps the place and start already chosen for the slide. */
export const withPicked = (old: Media, p: Picked): NonNullable<Media> => ({ place: old?.place ?? 'auto', start: old?.start ?? 0, ...p });

/** Media of the current slide in the settings column: preview, place on the TV, clip start, change, remove. */
export function MediaField({ media, name, startError, onChange }: { media: Media; name: string; startError?: string; onChange: (m: Media) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={s.field}>
      {media && <span className={s.label}>{ta.media.kinds[media.type]}</span>}
      {media && <MediaThumb media={media} className={s.preview} controls />}
      <div className={s.inlineBtns}>
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => setOpen(true)}>{media ? ta.media.change : ta.media.choose}</button>
        {media && <button className="btn btn-ghost btn-sm" type="button" onClick={() => onChange(null)}>{ta.media.remove}</button>}
      </div>
      {media && media.type !== 'audio' && (
        <>
          <Pills label={ta.media.place} value={media.place} options={MEDIA_PLACES} format={(v) => ta.media.places[v]} onChange={(place) => onChange({ ...media, place })} />
          <span className={s.help}>{ta.media.placeHelp[media.place]}</span>
        </>
      )}
      {media && media.type !== 'image' && (
        <NumberField name={`${name}.start`} label={ta.media.start} help={ta.media.startHelp} value={media.start} min={0} max={LIMITS.mediaStart} step={1} error={startError} onChange={(start) => onChange({ ...media, start })} />
      )}
      {open && (
        <MediaPicker
          onClose={() => setOpen(false)}
          onPick={(p) => {
            onChange(withPicked(media, p));
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

/** A still view of any media: an image, a video's first frame, a YouTube cover or a sound card. */
export function MediaThumb({ media, className, controls = false, onRatio, onBroken }: { media: Picked; className?: string; controls?: boolean; onRatio?: (r: number) => void; onBroken?: () => void }) {
  const [broken, setBrokenState] = useState(false);
  const setBroken = (b: boolean) => {
    setBrokenState(b);
    if (b) onBroken?.();
  };
  useEffect(() => setBrokenState(false), [media.url]);
  if (broken) return <p className={s.err}>{ta.media.broken}</p>;
  switch (media.type) {
    case 'image':
      return <img className={className} src={media.url} alt="" loading="lazy" onLoad={(e) => e.currentTarget.naturalHeight > 0 && onRatio?.(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} onError={() => setBroken(true)} />;
    case 'youtube':
      return <img className={className} src={youtubeThumb(youtubeId(media.url) ?? '')} alt="" loading="lazy" onError={() => setBroken(true)} />;
    case 'video':
      return <video className={className} src={media.url} preload="metadata" muted playsInline controls={controls} onLoadedMetadata={(e) => e.currentTarget.videoHeight > 0 && onRatio?.(e.currentTarget.videoWidth / e.currentTarget.videoHeight)} onError={() => setBroken(true)} />;
    case 'audio':
      return controls ? (
        <audio className={s.audioPreview} src={media.url} preload="metadata" controls onError={() => setBroken(true)} />
      ) : (
        <span className={`${className ?? ''} ${s.soundThumb}`}><SoundIcon />{ta.media.soundCard}</span>
      );
  }
}

export function SoundIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
    </svg>
  );
}

type Library = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; items: MediaItem[] };

export function MediaPicker({ onPick, onClose }: { onPick: (m: Picked) => void; onClose: () => void }) {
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
    if (r.ok) onPick({ type: r.data.type, url: r.data.url });
    else setUploadErr(uploadError(r.status));
  };

  // A file still shown by a quiz is not deleted: the author is told which quizzes use it.
  const remove = async (m: MediaItem) => {
    if (m.usedBy.length > 0) return setLibNote({ ok: false, text: ta.media.inUse(m.usedBy) });
    const r = await api.deleteMedia(m.url);
    if (!r.ok) return setLibNote({ ok: false, text: uploadError(r.status) });
    setLibNote({ ok: true, text: ta.media.deleted });
    if (library.kind === 'ready') setLibrary({ kind: 'ready', items: library.items.filter((x) => x.url !== m.url) });
  };

  const useUrl = (e: FormEvent) => {
    e.preventDefault();
    const ok = imageUrl(url);
    if (!ok) return setUrlError(ta.media.badUrl);
    onPick({ type: guessMediaType(ok), url: ok });
  };

  return (
    <dialog ref={dialog} className={s.dialog} aria-labelledby="media-title" onClose={onClose}>
      <div className={s.dialogHead}>
        <h2 id="media-title" className={s.dialogTitle}>{ta.media.title}</h2>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => dialog.current?.close()}>{ta.media.close}</button>
      </div>

      <section className={s.dialogPart}>
        <input ref={file} type="file" accept={ACCEPT} hidden onChange={(e) => void upload(e)} />
        <button className="btn btn-primary" type="button" aria-busy={uploading} onClick={() => file.current?.click()}>{ta.media.upload}</button>
        {uploadErr ? <p className={s.err} role="alert">{uploadErr}</p> : <p className={s.help}>{ta.media.uploadHelp}</p>}
      </section>

      <form className={s.dialogPart} onSubmit={useUrl} noValidate>
        <TextField label={ta.media.url} placeholder={ta.media.urlPlaceholder} value={url} error={urlError} help={youtubeId(url) ? ta.media.youtubeNote : undefined} onChange={(v) => { setUrl(v); setUrlError(undefined); }} />
        <button className="btn btn-secondary btn-sm" type="submit">{ta.media.useUrl}</button>
      </form>

      <section className={s.dialogPart}>
        <h3 className={s.label}>{ta.media.library}</h3>
        {libNote && <p className={libNote.ok ? s.help : s.err} role={libNote.ok ? 'status' : 'alert'}>{libNote.text}</p>}
        {library.kind === 'loading' && <p className={s.help}>{t.loading}</p>}
        {library.kind === 'error' && (
          <div className={s.inlineBtns}>
            <p className={s.err} role="alert">{ta.media.libraryError}</p>
            <button className="btn btn-secondary btn-sm" type="button" onClick={load}>{t.picker.retry}</button>
          </div>
        )}
        {library.kind === 'ready' && library.items.length === 0 && <p className={s.help}>{ta.media.libraryEmpty}</p>}
        {library.kind === 'ready' && library.items.length > 0 && (
          <ul className={s.library}>
            {library.items.map((m) => (
              <li key={m.url} className={s.libraryCell}>
                <button className={s.libraryItem} type="button" aria-label={ta.media.pick(ta.media.kinds[m.type]!)} onClick={() => onPick({ type: m.type, url: m.url })}>
                  <MediaThumb media={m} />
                </button>
                {/* a file still used by a quiz cannot go: say so before the click, and by whom */}
                {m.usedBy.length > 0 ? (
                  <span className={s.libraryUse} title={ta.media.inUse(m.usedBy)}>{ta.media.usedIn(m.usedBy.length)}</span>
                ) : (
                  <span className={s.libraryUse}>{ta.media.unused}</span>
                )}
                <button className={s.libraryDelete} type="button" aria-label={ta.media.deleteImage} title={ta.media.deleteImage} aria-disabled={m.usedBy.length > 0} onClick={() => void remove(m)}>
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

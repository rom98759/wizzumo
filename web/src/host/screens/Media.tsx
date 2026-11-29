import { useEffect, useRef, useState } from 'react';
import { clipSrc, youtubeEmbed, youtubeId, youtubeThumb } from '../../../../shared/media.ts';
import type { Media as MediaT } from '../../../../shared/quiz.ts';
import { t } from '../../i18n/fr.ts';
import s from './screens.module.css';

type Playback = { paused?: boolean; muted?: boolean };

/**
 * What a slide shows next to (or behind) its question. Videos and sounds start on their own,
 * follow the game's pause and the TV's sound button; a browser that refuses to play sound
 * before anyone touched the TV gets a button instead of silence.
 */
export function Media({ media, full = false, paused = false, muted = false, onRatio }: { media: MediaT; full?: boolean; onRatio?: (r: number) => void } & Playback) {
  const [broken, setBroken] = useState(false);
  if (!media) return null;
  const fullClass = full ? (s.mediaFull ?? '') : '';
  if (broken) return <div className={s.mediaBroken} aria-hidden="true" />;
  switch (media.type) {
    case 'image':
      return (
        <img
          className={`${s.media} ${fullClass}`}
          src={media.url}
          alt=""
          onLoad={(e) => e.currentTarget.naturalHeight > 0 && onRatio?.(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
          onError={() => setBroken(true)}
        />
      );
    case 'youtube':
      return <YouTube id={youtubeId(media.url) ?? ''} start={media.start} className={`${s.mediaFrame} ${fullClass}`} paused={paused} muted={muted} />;
    case 'video':
    case 'audio':
      return <Clip media={media} className={fullClass} paused={paused} muted={muted} onBroken={() => setBroken(true)} onRatio={onRatio} />;
  }
}

/** A small still of the media, to remind which question this was (correction, end results). Nothing for a sound. */
export function MediaThumb({ media, className }: { media: MediaT; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!media || broken || media.type === 'audio') return null;
  const cls = `${s.thumb} ${className ?? ''}`;
  if (media.type === 'video') return <video className={cls} src={clipSrc(media.url, media.start)} muted playsInline preload="metadata" aria-hidden="true" onError={() => setBroken(true)} />;
  const id = media.type === 'youtube' ? youtubeId(media.url) : null;
  const src = media.type === 'youtube' ? (id ? youtubeThumb(id) : '') : media.url;
  return <img className={cls} src={src} alt="" onError={() => setBroken(true)} />;
}

function Clip({ media, className, paused, muted, onBroken, onRatio }: { media: NonNullable<MediaT>; className: string; onBroken: () => void; onRatio?: (r: number) => void } & Required<Playback>) {
  const el = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [progress, setProgress] = useState(0);

  const play = () => {
    const m = el.current;
    if (!m) return;
    m.play().then(
      () => setBlocked(false),
      () => {
        // Sound needs a first touch on this page; a video still moves, silently, meanwhile.
        if (media.type === 'video' && !m.muted) {
          m.muted = true;
          void m.play().catch(() => undefined);
        }
        setBlocked(true);
      },
    );
  };
  useEffect(() => {
    const m = el.current;
    if (!m) return;
    m.muted = muted;
    if (paused) m.pause();
    else play();
  }, [paused, muted]);

  const unblock = () => {
    const m = el.current;
    if (!m) return;
    m.muted = muted;
    play();
  };
  const onTime = () => {
    const m = el.current;
    if (m && m.duration > 0) setProgress(m.currentTime / m.duration);
  };

  const button = blocked && (
    <button className={`btn btn-secondary btn-lg ${s.mediaStart} ${className ? s.mediaStartInline : ''}`} type="button" onClick={unblock}>
      {media.type === 'audio' ? t.tv.playSound : t.tv.unmuteVideo}
    </button>
  );
  if (media.type === 'video') {
    return (
      <>
        <div className={`${s.mediaBox} ${className}`}>
          <video ref={el} className={s.media} src={clipSrc(media.url, media.start)} playsInline preload="auto" onError={onBroken} onLoadedMetadata={(e) => e.currentTarget.videoHeight > 0 && onRatio?.(e.currentTarget.videoWidth / e.currentTarget.videoHeight)} />
          {!className && button}
        </div>
        {className && button}
      </>
    );
  }
  return (
    <div className={s.sound}>
      <audio ref={el} src={clipSrc(media.url, media.start)} preload="auto" onError={onBroken} onTimeUpdate={onTime} />
      <svg className={s.soundIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
      </svg>
      <span className={s.soundLabel}>{t.tv.listen}</span>
      <span className={s.soundTrack} aria-hidden="true"><span className={s.soundFill} style={{ transform: `scaleX(${progress})` }} /></span>
      {button}
    </div>
  );
}

const YT_ORIGIN = 'https://www.youtube-nocookie.com';

function YouTube({ id, start, className, paused, muted }: { id: string; start: number; className: string } & Required<Playback>) {
  const frame = useRef<HTMLIFrameElement>(null);
  // the video always starts muted (the only way a browser lets it start alone); sound comes once the page has had a key or a touch
  const [soundBlocked, setSoundBlocked] = useState(false);
  const command = (func: string) => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), YT_ORIGIN);
  const touched = () => (navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true;
  const sync = () => {
    const sound = !muted && touched();
    command(sound ? 'unMute' : 'mute');
    setSoundBlocked(!muted && !sound);
    command(paused ? 'pauseVideo' : 'playVideo');
  };
  useEffect(sync, [paused, muted]);
  const unmute = () => {
    command('unMute');
    setSoundBlocked(false);
  };
  return (
    <div className={`${s.ytBox} ${className}`}>
      <iframe
        ref={frame}
        className={s.ytFrame}
        src={youtubeEmbed(id, start)}
        title={t.tv.youtube}
        allow="autoplay; encrypted-media; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={sync}
      />
      {soundBlocked && (
        <button className={`btn btn-secondary btn-lg ${s.mediaStart}`} type="button" onClick={unmute}>{t.tv.unmuteVideo}</button>
      )}
    </div>
  );
}

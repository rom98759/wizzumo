import { useEffect, useState } from 'react';
import type { HostView } from '../../../shared/protocol.ts';
import type { KClient } from '../net/client.ts';
import { currentTrack } from '../audio/music.ts';
import { t } from '../i18n/fr.ts';
import { MusicIcon, SkipIcon } from '../ui/MusicIcon.tsx';
import s from './host.module.css';

/** How long the title stays next to the buttons after a track starts. */
const TITLE_MS = 6000;

/** Music on/off and next track, with the title shown for a moment when a track starts. */
export function MusicControls({ view, socket, audible }: { view: HostView; socket: KClient; audible: boolean }) {
  const track = currentTrack(view);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (!audible || !track) return;
    setFresh(true);
    const id = setTimeout(() => setFresh(false), TITLE_MS);
    return () => clearTimeout(id);
  }, [view.music.track, audible]);
  const on = view.music.on;
  return (
    <>
      <button className="btn btn-ghost btn-icon" type="button" aria-pressed={on} aria-label={on ? t.tv.musicOff : t.tv.musicOn} title={on ? t.tv.musicOff : t.tv.musicOn} onClick={() => socket.emit('host:settings', { music: !on })}>
        <MusicIcon off={!on} size={22} />
      </button>
      {on && track && (
        <button className="btn btn-ghost btn-icon" type="button" aria-label={t.tv.nextTrack} title={`${t.tv.nextTrack} · ${t.tv.nowPlaying(track.title, track.author)}`} onClick={() => socket.emit('host:music:skip', { from: view.music.track! })}>
          <SkipIcon size={22} />
        </button>
      )}
      {on && track && (
        <span className={s.nowPlaying} data-shown={fresh && audible} aria-live="polite">
          {fresh && audible ? t.tv.nowPlaying(track.title, track.author) : ''}
        </span>
      )}
    </>
  );
}

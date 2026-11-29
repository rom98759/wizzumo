export const MEDIA_TYPES = ['image', 'video', 'audio', 'youtube'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];
/** Where the media goes on the TV: auto picks top or right from its shape; full = behind the whole slide. */
export const MEDIA_PLACES = ['auto', 'top', 'left', 'right', 'full'] as const;
export type MediaPlace = (typeof MEDIA_PLACES)[number];
export type MediaLayout = Exclude<MediaPlace, 'auto'>;

/** Width / height under which a picture reads better beside the question than above it. */
const TALL = 1.15;
/** Width / height over which a picture needs the full width, even next to answers. */
const PANORAMA = 2.2;

/** What else the slide shows: answer tiles on the TV, and whether its text is long (body, long question). */
export type SlideShape = { tiles: number; longText: boolean };

/**
 * The layout actually drawn, the same on the TV, in the editor and in its thumbnails. `ratio` is the media's
 * width / height, null until it is known. On a 16:9 screen a media beside the text is usually the bigger one:
 * it goes on top only when it is wide and the slide has nothing but a short question. A sound is only a small
 * player: it always sits on top.
 */
export function mediaLayout(media: { type: MediaType; place: MediaPlace }, ratio: number | null, shape: SlideShape): MediaLayout {
  if (media.type === 'audio') return 'top';
  if (media.place !== 'auto') return media.place;
  if (ratio !== null && ratio < TALL) return 'right';
  if (ratio !== null && ratio > PANORAMA) return 'top';
  return shape.tiles === 0 && !shape.longText ? 'top' : 'right';
}

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const VIDEO_ID = /^[\w-]{11}$/;

/** The 11-character video id of a YouTube link, or null when the link is not one. */
export function youtubeId(link: string): string | null {
  let u: URL;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const parts = u.pathname.split('/').filter(Boolean);
  let id: string | null | undefined = null;
  if (u.hostname === 'youtu.be') id = parts[0];
  else if (YOUTUBE_HOSTS.has(u.hostname)) {
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') id = parts[1];
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

/** The no-cookie player: nothing is stored on the TV until the video plays. */
export function youtubeEmbed(id: string, start: number): string {
  const q = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    start: String(start),
    controls: '0',
    modestbranding: '1',
    iv_load_policy: '3',
    fs: '0',
    disablekb: '1',
    cc_load_policy: '0',
    rel: '0',
    playsinline: '1',
    enablejsapi: '1',
  });
  return `https://www.youtube-nocookie.com/embed/${id}?${q}`;
}

export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i;
const AUDIO_EXT = /\.(mp3|ogg|oga|wav|m4a|aac|flac|opus)$/i;

/** What a pasted address most likely is; anything unrecognised stays an image, as before. */
export function guessMediaType(link: string): MediaType {
  if (youtubeId(link)) return 'youtube';
  const path = link.split(/[?#]/)[0] ?? '';
  if (VIDEO_EXT.test(path)) return 'video';
  if (AUDIO_EXT.test(path)) return 'audio';
  return 'image';
}

/** A clip address that starts `start` seconds in, with a media fragment the browser understands. */
export const clipSrc = (url: string, start: number) => (start > 0 ? `${url.split('#')[0]}#t=${start}` : url);

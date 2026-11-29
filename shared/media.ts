export const MEDIA_TYPES = ['image', 'video', 'audio', 'youtube'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];
/** Where the media goes on the TV: auto picks top or right from its shape; full = behind the whole slide. */
export const MEDIA_PLACES = ['auto', 'top', 'left', 'right', 'full'] as const;
export type MediaPlace = (typeof MEDIA_PLACES)[number];
export type MediaLayout = Exclude<MediaPlace, 'auto'>;

/** Width / height under which a picture reads better beside the question than above the answers. */
const TALL = 1.15;

/**
 * The layout actually drawn. `ratio` is the media's width / height, null until it is known
 * (a YouTube player is always 16:9). A sound is only a small player: it always sits on top.
 */
export function mediaLayout(media: { type: MediaType; place: MediaPlace }, ratio: number | null, cramped = false): MediaLayout {
  if (media.type === 'audio') return 'top';
  if (media.place !== 'auto') return media.place;
  return cramped || (ratio !== null && ratio < TALL) ? 'right' : 'top';
}

type Box = { width: number; height: number };
/** Area of a `ratio` (width / height) picture fitted inside a box. */
const fitted = (box: Box, ratio: number) => {
  const w = Math.min(box.width, box.height * ratio);
  return Math.max(0, w) * Math.max(0, w / ratio);
};
/** Beside must show the media this much bigger to be worth moving it away from the answers. */
const SIDE_GAIN = 1.15;

/**
 * Auto placement, measured: true when the media, drawn above the answers in `slot`, would be clearly
 * smaller than in half of the `area` (long question, four answers on a short screen).
 */
export function besideIsBigger(area: Box, slot: Box, ratio: number, gap: number): boolean {
  const half = { width: (area.width - gap) / 2, height: area.height };
  return fitted(half, ratio) > fitted(slot, ratio) * SIDE_GAIN;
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
  const q = new URLSearchParams({ autoplay: '1', start: String(start), rel: '0', playsinline: '1', enablejsapi: '1' });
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

export const MEDIA_TYPES = ['image', 'video', 'audio', 'youtube'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];
/** normal = beside the question, large = most of the screen, full = behind everything. */
export const MEDIA_SIZES = ['normal', 'large', 'full'] as const;
export type MediaSize = (typeof MEDIA_SIZES)[number];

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

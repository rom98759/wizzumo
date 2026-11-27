import { useState } from 'react';
import type { Media as MediaT } from '../../../../shared/quiz.ts';
import s from './screens.module.css';

/** A broken image leaves a neutral space instead of the browser's broken-image icon. */
export function Media({ media }: { media: MediaT }) {
  const [broken, setBroken] = useState(false);
  if (!media) return null;
  if (broken) return <div className={s.mediaBroken} aria-hidden="true" />;
  return <img className={s.media} src={media.url} alt="" onError={() => setBroken(true)} />;
}

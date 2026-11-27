import { useEffect } from 'react';
import type { PlayerView } from '../../../shared/protocol.ts';
import { formatPoints, formatRank } from '../i18n/format.ts';
import { t } from '../i18n/fr.ts';
import { correctText, resultTone, vibrationPattern } from './feedback.ts';
import { Phone } from './Phone.tsx';
import s from './player.module.css';

type RevealView = Extract<PlayerView, { phase: 'reveal' }>;

export function Result({ view }: { view: RevealView }) {
  const { result, question } = view;
  const tone = resultTone(result, question);
  useEffect(() => {
    const pattern = vibrationPattern(tone);
    if (pattern.length) navigator.vibrate?.(pattern);
  }, [tone, view.progress.index]);

  const answer = tone === 'ok' ? null : correctText(question, view.reveal);
  const r = t.result;
  return (
    <Phone progress={view.progress} me={view.me}>
      <div className={`${s.result} ${s[tone]} num`} role="status">
        <div className={s.big}>{r.title[tone](result.answered)}</div>
        {result.points > 0 && <div className={s.gain}>+&nbsp;{formatPoints(result.points)}</div>}
        {answer && <p>{r.answerWas(answer)}</p>}
        <div className={s.badgeLine}>
          {result.streak >= 2 && <span>{r.streak(result.streak)}</span>}
          {tone !== 'neutral' && <span>{formatRank(result.rank)}</span>}
        </div>
      </div>
    </Phone>
  );
}

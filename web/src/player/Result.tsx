import { useEffect } from 'react';
import type { PlayerView } from '../../../shared/protocol.ts';
import { formatPoints, formatRank } from '../i18n/format.ts';
import { myLine, t } from '../i18n/fr.ts';
import { correctText, resultTone, vibrationPattern } from './feedback.ts';
import { Flame } from '../ui/Flame.tsx';
import s from './player.module.css';

type RevealView = Extract<PlayerView, { phase: 'reveal' }>;

export function Result({ view }: { view: RevealView }) {
  const { result, question, me } = view;
  const tone = resultTone(result, question);
  useEffect(() => {
    const pattern = vibrationPattern(tone);
    if (pattern.length) navigator.vibrate?.(pattern);
  }, [tone, view.progress.index]);

  const answer = tone === 'ok' ? null : correctText(question, view.reveal);
  const r = t.result;
  const rank = formatRank(result.rank);
  return (
    <main className={`${s.res} ${s[tone]} num`}>
      <div className={s.resBody} role="status">
        {tone !== 'neutral' && (
          <span className={s.badge} aria-hidden="true">
            <svg viewBox="0 0 24 24">{tone === 'ko' ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M5 12.5 10 17.5 19 7" />}</svg>
          </span>
        )}
        <h1 className={s.resTitle}>{r.title[tone](result.answered)}</h1>
        {result.points > 0 && <div className={s.resPts}>+{formatPoints(result.points)}</div>}
        {answer && <p className={s.resAnswer}>{r.answerWasLead} <strong>{answer}</strong></p>}
        {tone !== 'neutral' && (
          <div className={s.chips}>
            {result.streak >= 2 && <span className={`${s.chip} ${s.streakChip}`}><Flame />{r.streak(result.streak)}</span>}
            <span className={s.chip} aria-label={r.rankLabel(rank, me.delta)}>{r.rankMove(rank, me.delta)}</span>
          </div>
        )}
        {result.line && <p className={s.resLine}>{myLine(result.line, view.progress.index)}</p>}
      </div>
    </main>
  );
}

import type { CSSProperties } from 'react';
import type { Scale } from '../../../../shared/quiz.ts';
import { npsGroup, scaleMax, scaleStats, scaleValues } from '../../../../shared/scale.ts';
import { t } from '../../i18n/fr.ts';
import { formatValue } from '../../player/answer.ts';
import s from './screens.module.css';

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** A scale's votes: one bar per value, the average (or, on 0-10, the NPS) in big on the right. */
export function ScaleBars({ scale, low, high, counts, narrow = false }: { scale: Scale; low: string; high: string; counts: number[]; narrow?: boolean }) {
  const values = scaleValues(scale);
  const stats = scaleStats(scale, counts);
  const max = Math.max(1, ...counts);
  const nps = scale === '0-10';
  return (
    <div className={`${s.scale} num`} data-nps={nps} data-narrow={narrow}>
      <div className={s.scaleChart}>
      <ol className={s.scaleCols}>
        {values.map((v, i) => {
          const n = counts[i] ?? 0;
          return (
            <li key={v} className={s.scaleCol} data-group={nps ? npsGroup(v) : undefined} data-top={!nps && stats.top === v}>
              <span className={s.scaleTrack} aria-hidden="true">
                <span className={s.scaleBar} style={{ '--h': n / max } as CSSProperties}>{n > 0 ? n : ''}</span>
              </span>
              <span className={s.scaleValue}>{v}</span>
              <span className="sr-only">{t.tv.scaleVotes(v, n)}</span>
            </li>
          );
        })}
      </ol>
      {(low || high) && (
        <p className={s.scaleEnds}>
          <span>{low}</span>
          <span>{high}</span>
        </p>
      )}
      </div>
      <div className={s.scaleSum}>
        {stats.voters === 0 ? (
          <p className={s.scaleLine}>{t.tv.noVotes}</p>
        ) : stats.nps ? (
          <>
            <span className={s.scaleLabel}>{t.tv.npsScore}</span>
            <strong className={s.scaleBig} data-tone={stats.nps.score > 0 ? 'good' : stats.nps.score < 0 ? 'bad' : undefined}>{signed(stats.nps.score)}</strong>
            <ul className={s.npsGroups}>
              <li data-group="promoter">{t.tv.nps.promoters(stats.nps.promoters)}</li>
              <li data-group="passive">{t.tv.nps.passives(stats.nps.passives)}</li>
              <li data-group="detractor">{t.tv.nps.detractors(stats.nps.detractors)}</li>
            </ul>
          </>
        ) : (
          <>
            <span className={s.scaleLabel}>{t.tv.scaleAverage}</span>
            <strong className={s.scaleBig}>{formatValue(stats.average ?? 0)}<small> {t.tv.scaleOutOf(scaleMax(scale))}</small></strong>
            <p className={s.scaleLine}>{stats.top !== null ? t.tv.scaleTop(stats.top) : t.tv.scaleTie}</p>
          </>
        )}
      </div>
    </div>
  );
}

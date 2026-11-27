import { useEffect, useState } from 'react';
import type { HostView, PlayerEntry, PollReveal, PublicQuestion, Reveal as RevealT } from '../../../../shared/protocol.ts';
import { t } from '../../i18n/fr.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { Shape, ansVars } from '../../ui/Shape.tsx';
import { cloudSizes, revealDelayMs, sliderPercent } from '../reveal.ts';
import { Fact } from './Fact.tsx';
import { choiceOptions } from './Question.tsx';
import s from './screens.module.css';

type RevealView = Extract<HostView, { phase: 'reveal' }>;

const num = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 }).format(n);

export function Reveal({ view }: { view: RevealView }) {
  // Suspense: counts show first, the correct answer lights up a moment later.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(false);
    const id = setTimeout(() => setShown(true), revealDelayMs());
    return () => clearTimeout(id);
  }, [view.progress.index]);
  const q = view.question;
  return (
    <main className={`${s.tv} ${s.revealGrid}`}>
      <div className={`${s.meta} num`}>
        <span>{t.progress(view.progress.index + 1, view.progress.total)}</span>
        <span className={s.metaQ}>{q.question}</span>
      </div>
      <RevealBody q={q} reveal={view.reveal} shown={shown} players={view.players} />
      {shown && <Fact facts={view.facts} players={view.players} />}
    </main>
  );
}

function RevealBody({ q, reveal, shown, players }: { q: PublicQuestion; reveal: RevealT | PollReveal; shown: boolean; players: PlayerEntry[] }) {
  switch (reveal.kind) {
    case 'choice':
    case 'poll': {
      const options = choiceOptions(q);
      const correct = reveal.kind === 'choice' ? reveal.correct : null;
      const max = Math.max(1, ...reveal.counts);
      return (
        <div className={s.answers}>
          {options.map((o, i) => {
            const ok = correct?.includes(i);
            const cls = !shown || !correct ? '' : ok ? s.ansOk : s.ansDim;
            return (
              <div key={i} className={`${s.ans} ${cls}`} style={ansVars(i)}>
                {reveal.kind === 'poll' && <span className={s.pollBar} style={{ transform: `scaleX(${(reveal.counts[i] ?? 0) / max})` }} aria-hidden="true" />}
                <Shape index={i} className={s.shape} />
                <span className={s.ansText}>{o}</span>
                <span className={`${s.count} num`}>{reveal.counts[i] ?? 0}</span>
              </div>
            );
          })}
        </div>
      );
    }
    case 'slider': {
      if (q.type !== 'slider') return null;
      const lo = sliderPercent(reveal.correct - reveal.margin, q.min, q.max);
      const hi = sliderPercent(reveal.correct + reveal.margin, q.min, q.max);
      return (
        <div className={s.ruler}>
          <div className={s.rulerTrack}>
            {shown && <span className={s.rulerZone} style={{ left: `${lo}%`, width: `${Math.max(hi - lo, 0.5)}%` }} />}
            {reveal.values.map((v) => {
              const p = players.find((x) => x.id === v.playerId);
              return p ? (
                <span key={v.playerId} className={s.rulerAv} style={{ left: `${sliderPercent(v.value, q.min, q.max)}%` }} title={`${p.name} : ${num(v.value)}`}>
                  <Avatar emoji={p.avatar} size="md" />
                </span>
              ) : null;
            })}
          </div>
          <div className={`${s.rulerEnds} num`}><span>{num(q.min)}</span><span>{num(q.max)}</span></div>
          {shown && <p className={`${s.rulerAnswer} num`}>{t.tv.answerWas(`${num(reveal.correct)}${q.unit ? ` ${q.unit}` : ''}`)}</p>}
        </div>
      );
    }
    case 'open': {
      const sizes = cloudSizes(reveal.answers);
      return (
        <div className={s.openReveal}>
          <div className={s.cloud}>
            {reveal.answers.length === 0 && <p className={s.hintBig}>{t.tv.noAnswers}</p>}
            {reveal.answers.map((a, i) => (
              <span key={a.text} className={`${s.word} ${shown && a.correct ? s.wordOk : ''}`} data-size={sizes[i]}>
                {a.text}
              </span>
            ))}
          </div>
          {shown && !reveal.answers.some((a) => a.correct) && reveal.accepted[0] && <p className={s.rulerAnswer}>{t.tv.answerWas(reveal.accepted[0])}</p>}
        </div>
      );
    }
    case 'order': {
      if (q.type !== 'order') return null;
      return (
        <div className={s.openReveal}>
          <ol className={s.orderList}>
            {reveal.correctOrder.map((item, pos) => (
              <li key={item} className={shown ? s.orderShown : undefined} style={{ animationDelay: `${pos * 150}ms` }}>
                <span className="num">{pos + 1}</span>
                {q.items[item]}
              </li>
            ))}
          </ol>
          {shown && <p className={`${s.factSub} num`}>{t.tv.perfect(reveal.perfectCount)}</p>}
        </div>
      );
    }
  }
}

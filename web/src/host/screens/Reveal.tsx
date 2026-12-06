import { useEffect, useState, type CSSProperties } from 'react';
import { FIT, fitLevel, longest } from '../../ui/fit.ts';
import type { HostView, PlayerEntry, PollReveal, PublicQuestion, Reveal as RevealT } from '../../../../shared/protocol.ts';
import { t } from '../../i18n/fr.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { Shape, ansColorVars, ansVars } from '../../ui/Shape.tsx';
import { factOnReveal } from '../board.ts';
import { cloudSizes, revealDelayMs, rulerRows, sliderPercent } from '../reveal.ts';
import { Fact } from './Fact.tsx';
import { WordCloud } from './WordCloud.tsx';
import { ScaleBars } from './ScaleBars.tsx';
import { PinRevealView } from './PinReveal.tsx';
import { PostItWall } from './PostItWall.tsx';
import { MediaThumb } from './Media.tsx';
import { choiceOptions } from './Question.tsx';
import s from './screens.module.css';
import { formatValue as num } from '../../player/answer.ts';

type RevealView = Extract<HostView, { phase: 'reveal' }>;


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
      <h1 className="sr-only">{t.remote.phase.reveal} : {q.question}</h1>
      <div className={`${s.meta} num`}>
        <span>{t.progress(view.progress.index + 1, view.progress.total)}</span>
        <span className={s.metaAsk}>
          <MediaThumb media={q.media} className={s.metaThumb} />
          <span className={s.metaQ}>{q.question}</span>
        </span>
      </div>
      <RevealBody q={q} reveal={view.reveal} shown={shown} players={view.players} />
      {shown && factOnReveal(q.type, view.progress.index, view.progress.total, view.showLeaderboard) && (
        <Fact facts={view.facts} players={view.players} seed={view.progress.index} sub={false} small />
      )}
    </main>
  );
}

const VOTERS_SHOWN = 6;

/** The faces under a bar: who picked it, a few of them and how many more. */
function Voters({ ids, players }: { ids: string[]; players: PlayerEntry[] }) {
  const who = ids.flatMap((id) => players.find((p) => p.id === id) ?? []);
  if (who.length === 0) return <span className={s.voters} aria-hidden="true" />;
  const shown = who.length > VOTERS_SHOWN ? who.slice(0, VOTERS_SHOWN - 1) : who;
  return (
    <span className={s.voters} title={who.map((p) => p.name).join(', ')}>
      {shown.map((p) => <Avatar key={p.id} emoji={p.avatar} size="sm" />)}
      {shown.length < who.length && <span className={`${s.votersMore} num`}>{t.results.moreNames(who.length - shown.length)}</span>}
      <span className="sr-only">{who.map((p) => p.name).join(', ')}</span>
    </span>
  );
}

function RevealBody({ q, reveal, shown, players }: { q: PublicQuestion; reveal: RevealT | PollReveal; shown: boolean; players: PlayerEntry[] }) {
  switch (reveal.kind) {
    case 'cloud':
      return <WordCloud words={reveal.words} />;
    case 'brainstorm':
      return <PostItWall mode="result" ideas={reveal.ideas.map((i) => ({ id: i.id, text: i.text, votes: i.votes, by: i.authors.flatMap((id) => players.find((p) => p.id === id) ?? []).map((p) => ({ name: p.name, avatar: p.avatar })) }))} />;
    case 'pin':
      return q.type === 'pin' ? <PinRevealView board={q.board} reveal={reveal} players={players} /> : null;
    case 'scale':
      return q.type === 'scale' ? <ScaleBars scale={q.scale} low={q.low} high={q.high} counts={reveal.counts} /> : null;
    case 'choice':
    case 'poll': {
      const options = choiceOptions(q);
      const correct = reveal.kind === 'choice' ? reveal.correct : null;
      const max = Math.max(1, ...reveal.counts);
      const tone = (i: number) => (!shown || !correct ? '' : correct.includes(i) ? s.ansOk : s.ansDim);
      return (
        <div className={s.choiceReveal}>
          {/* How many picked each answer and who: bars grow, then the right one stays lit. */}
          <div className={`${s.bars} num`} aria-hidden="true">
            {options.map((_, i) => (
              <div key={i} className={`${s.barCol} ${shown && correct && !correct.includes(i) ? s.barDim : ''}`} style={ansColorVars(i)}>
                <div className={s.barTrack}>
                  <span className={s.barCount}>{reveal.counts[i] ?? 0}</span>
                  <span className={s.bar} style={{ '--h': (reveal.counts[i] ?? 0) / max } as CSSProperties} />
                </div>
                <Shape index={i} className={s.barShape} />
                <Voters ids={reveal.pickedBy[i] ?? []} players={players} />
              </div>
            ))}
          </div>
          <div className={s.answers} data-fit={fitLevel(longest(options), FIT.tvAnswers)}>
            {options.map((o, i) => (
              <div key={i} className={`${s.ans} ${s.ansSlim} ${tone(i)}`} style={tone(i) === s.ansDim ? ansColorVars(i) : ansVars(i)}>
                <Shape index={i} className={s.shape} />
                <span className={s.ansText}>{o}</span>
                <span className="sr-only">{t.tv.votes(reveal.counts[i] ?? 0)}</span>
                {shown && correct?.includes(i) && <span className={s.check} role="img" aria-label={t.tv.rightAnswer}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" /></svg></span>}
              </div>
            ))}
          </div>
        </div>
      );
    }
    case 'slider': {
      if (q.type !== 'slider') return null;
      const lo = sliderPercent(reveal.correct - reveal.margin, q.min, q.max);
      const hi = sliderPercent(reveal.correct + reveal.margin, q.min, q.max);
      // Many guesses: smaller avatars, stacked in rows where they bunch up.
      const crowd = reveal.values.length > 24;
      const percents = reveal.values.map((v) => sliderPercent(v.value, q.min, q.max));
      const rows = rulerRows(percents, crowd ? 2.5 : 4);
      const height = Math.max(0, ...rows) + 1;
      return (
        <div className={s.ruler}>
          <div className={s.rulerTrack} style={{ '--rows': height, '--row': crowd ? '1.9rem' : '2.6rem' } as CSSProperties}>
            {shown && <span className={s.rulerZone} style={{ left: `${lo}%`, width: `${Math.max(hi - lo, 0.5)}%` }} />}
            {reveal.values.map((v, i) => {
              const p = players.find((x) => x.id === v.playerId);
              return p ? (
                <span key={v.playerId} className={s.rulerAv} style={{ left: `${percents[i]}%`, '--r': rows[i] } as CSSProperties} title={`${p.name} : ${num(v.value)}`}>
                  <Avatar emoji={p.avatar} size={crowd ? 'sm' : 'md'} />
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
          <div className={s.given}>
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

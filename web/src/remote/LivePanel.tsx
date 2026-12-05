import type { CSSProperties } from 'react';
import type { HostView, PlayerEntry, PollReveal, PublicQuestion, Reveal, RosterEntry } from '../../../shared/protocol.ts';
import { TRUE_FALSE_OPTIONS } from '../../../shared/quiz.ts';
import { scaleMax, scaleStats, scaleValues } from '../../../shared/scale.ts';
import { formatPoints } from '../i18n/format.ts';
import { t } from '../i18n/fr.ts';
import { formatValue } from '../player/answer.ts';
import { shownText } from '../host/results.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Shape, ansColorVars } from '../ui/Shape.tsx';
import s from './remote.module.css';

const TOP = 5;

/**
 * What the animator wants at a glance on the phone: the answers as they arrive (the TV keeps them
 * hidden until the reveal), then the standings.
 */
export function LivePanel({ view, live, roster, onAuthors }: { view: HostView; live: Reveal | PollReveal | null; roster: RosterEntry[] | null; onAuthors: (on: boolean) => void }) {
  // a brainstorm's live tally names the authors even once the TV shows the result: the animator decides what the TV shows
  const tally = live?.kind === 'brainstorm' ? live : view.phase === 'reveal' ? view.reveal : live;
  const q = 'question' in view ? view.question : null;
  return (
    <>
      {view.phase === 'answering' && (
        <p className={`${s.answered} num`}>
          <span className={s.answeredBar} style={{ '--p': view.total ? view.answered / view.total : 0 } as CSSProperties} aria-hidden="true" />
          {t.tv.answered(view.answered, view.total)}
        </p>
      )}
      {q?.type === 'brainstorm' && (view.phase === 'answering' || view.phase === 'reveal') && (
        <div className={s.block}>
          <button className="btn btn-secondary" type="button" aria-pressed={view.authors} onClick={() => onAuthors(!view.authors)}>
            {view.authors ? t.remote.authorsHide : t.remote.authorsShow}
          </button>
          <p className={s.muted}>{t.remote.authorsHint}</p>
        </div>
      )}
      {roster && roster.length > 0 && <Roster roster={roster} />}
      {q && tally && <Tally q={q} tally={tally} players={view.players} />}
      {(view.phase === 'leaderboard' || (view.phase === 'podium' && !view.results) || view.phase === 'reveal') && <Top players={view.players} />}
      {view.phase === 'lobby' && view.players.length > 0 && (
        <ul className={s.lobbyPlayers} aria-label={t.lobby.playersLabel}>
          {view.players.map((p) => (
            <li key={p.id}><Avatar emoji={p.avatar} size="sm" /> {p.name}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function Tally({ q, tally, players }: { q: PublicQuestion; tally: Reveal | PollReveal; players: PlayerEntry[] }) {
  if (tally.kind === 'choice' || tally.kind === 'poll') {
    const options = q.type === 'true_false' ? TRUE_FALSE_OPTIONS : 'options' in q ? q.options : [];
    const max = Math.max(1, ...tally.counts);
    const correct = tally.kind === 'choice' ? tally.correct : [];
    return (
      <section className={s.tally} aria-label={t.remote.liveVotes}>
        <h2 className={s.label}>{t.remote.liveVotes}</h2>
        <ul>
          {options.map((o, i) => (
            <li key={i} className={s.vote} style={ansColorVars(i)} data-ok={correct.includes(i)}>
              <Shape index={i} className={s.voteShape} />
              <span className={s.voteText}>{o}</span>
              {correct.includes(i) && <span className={s.voteOk} aria-label={t.tv.rightAnswer}>✓</span>}
              <span className={`${s.voteCount} num`}>{tally.counts[i] ?? 0}</span>
              <span className={s.voteBar} style={{ '--p': (tally.counts[i] ?? 0) / max } as CSSProperties} aria-hidden="true" />
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (tally.kind === 'slider') {
    const values = tally.values.map((v) => v.value);
    const near = values.filter((v) => Math.abs(v - tally.correct) <= tally.margin).length;
    const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
    return (
      <section className={s.tally} aria-label={t.remote.liveVotes}>
        <h2 className={s.label}>{t.remote.liveVotes}</h2>
        <p className="num">{t.remote.sliderLive(formatValue(tally.correct), near, values.length)}</p>
        {avg !== null && <p className={`${s.muted} num`}>{t.remote.average(formatValue(Math.round(avg * 100) / 100))}</p>}
      </section>
    );
  }
  if (tally.kind === 'open') {
    return (
      <section className={s.tally} aria-label={t.remote.liveVotes}>
        <h2 className={s.label}>{t.remote.typed}</h2>
        {tally.answers.length === 0 && <p className={s.muted}>{t.remote.noAnswerYet}</p>}
        <ul className={s.typed}>
          {tally.answers.slice(0, 12).map((a) => (
            <li key={a.text} data-ok={a.correct}>
              <span>{a.text}</span>
              <span className="num">{a.count}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (tally.kind === 'brainstorm') {
    const name = (id: string) => players.find((p) => p.id === id)?.name ?? '';
    return (
      <section className={s.tally} aria-label={t.remote.ideasLive(tally.ideas.length)}>
        <h2 className={s.label}>{t.remote.ideasLive(tally.ideas.length)}</h2>
        {tally.ideas.length === 0 && <p className={s.muted}>{t.remote.noAnswerYet}</p>}
        <ul className={s.typed}>
          {tally.ideas.slice(0, 12).map((i) => (
            <li key={i.id}>
              <span>{i.text}{i.authors.length > 0 ? ` · ${i.authors.map(name).join(', ')}` : ''}</span>
              <span className="num">{i.votes}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (tally.kind === 'cloud') {
    return (
      <section className={s.tally} aria-label={t.remote.cloudWords(tally.words.length)}>
        <h2 className={s.label}>{t.remote.cloudWords(tally.words.length)}</h2>
        {tally.words.length === 0 && <p className={s.muted}>{t.remote.noAnswerYet}</p>}
        <ul className={s.typed}>
          {tally.words.slice(0, 12).map((w) => (
            <li key={w.text}>
              <span>{w.text}</span>
              <span className="num">{w.count}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (tally.kind === 'scale') {
    if (q.type !== 'scale') return null;
    const max = Math.max(1, ...tally.counts);
    const stats = scaleStats(q.scale, tally.counts);
    return (
      <section className={s.tally} aria-label={t.remote.liveVotes}>
        <h2 className={s.label}>{t.remote.liveVotes}</h2>
        <ul>
          {scaleValues(q.scale).map((v, i) => (
            <li key={v} className={s.vote} style={ansColorVars(0)}>
              <span className={`${s.voteText} num`}>{v}{i === 0 && q.low ? ` · ${q.low}` : ''}{v === scaleMax(q.scale) && q.high ? ` · ${q.high}` : ''}</span>
              <span className={`${s.voteCount} num`}>{tally.counts[i] ?? 0}</span>
              <span className={s.voteBar} style={{ '--p': (tally.counts[i] ?? 0) / max } as CSSProperties} aria-hidden="true" />
            </li>
          ))}
        </ul>
        {stats.nps ? (
          <p className={`${s.muted} num`}>{t.tv.npsScore} : {stats.nps.score}</p>
        ) : (
          stats.average !== null && <p className={`${s.muted} num`}>{t.remote.average(formatValue(stats.average))}</p>
        )}
      </section>
    );
  }
  if (tally.kind === 'pin') {
    const closest = [...tally.pins].reverse().slice(0, 5);
    return (
      <section className={s.tally} aria-label={t.remote.liveVotes}>
        <h2 className={s.label}>{t.remote.pinsLive(tally.pins.length)}</h2>
        {closest.length === 0 && <p className={s.muted}>{t.remote.noAnswerYet}</p>}
        <ul className={s.typed}>
          {closest.map((p) => (
            <li key={p.playerId}>
              <span>{players.find((x) => x.id === p.playerId)?.name ?? ''}</span>
              {tally.target && <span className="num">{t.tv.pinDistance(p.distance, tally.unit)}</span>}
            </li>
          ))}
        </ul>
      </section>
    );
  }
  return <p className={`${s.muted} num`}>{t.remote.perfectOrder(tally.perfectCount)}</p>;
}

const MARK: Record<RosterEntry['status'], string> = { right: '✓', partial: '≈', wrong: '✕', voted: '●', waiting: '…' };

/** Each player as they answer: right, wrong or still thinking. Only the remote ever sees this before the reveal. */
function Roster({ roster }: { roster: RosterEntry[] }) {
  const count = (st: RosterEntry['status']) => roster.filter((r) => r.status === st).length;
  return (
    <section className={s.tally} aria-label={t.remote.whoLabel}>
      <h2 className={s.label}>
        {t.remote.who}
        <span className={`${s.whoSum} num`}>{t.remote.whoSummary(count('right') + count('partial'), count('wrong'), count('waiting'))}</span>
      </h2>
      <ul className={s.who}>
        {roster.map((r) => (
          <li key={r.id} data-status={r.status}>
            <Avatar emoji={r.avatar} size="sm" />
            <span className={s.voteText}>{r.name}{r.answer && <small className={s.whoAnswer}> {shownText(r.answer, formatValue)}</small>}</span>
            <span className={s.whoMark} aria-label={t.remote.status[r.status]}>{MARK[r.status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Top({ players }: { players: PlayerEntry[] }) {
  const top = [...players].sort((a, b) => a.rank - b.rank).slice(0, TOP);
  if (top.length === 0) return null;
  return (
    <section className={s.tally} aria-label={t.remote.liveStandings}>
      <h2 className={s.label}>{t.remote.liveStandings}</h2>
      <ol className={s.standings}>
        {top.map((p) => (
          <li key={p.id}>
            <span className={`${s.rank} num`}>{p.rank}</span>
            <Avatar emoji={p.avatar} size="sm" />
            <span className={s.voteText}>{p.name}</span>
            <span className="num">{formatPoints(p.score)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

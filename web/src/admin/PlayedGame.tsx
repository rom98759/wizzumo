import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import type { ArchivedResults, OpinionShown, ResultCell, ResultsAnswer, ResultsTitle } from '../../../shared/protocol.ts';
import { boardRatio, boardSrc } from '../../../shared/pin.ts';
import { MediaThumb } from '../host/screens/Media.tsx';
import { shownText } from '../host/results.ts';
import { formatPoints, formatSeconds } from '../i18n/format.ts';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { api, type HistoryEntry } from '../net/api.ts';
import type { AdminPage } from '../router.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { adminPath } from './nav.ts';
import { answerGroups, opinionBars, successRate } from './played.ts';
import s from './played.module.css';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'missing' }
  | { kind: 'ready'; entry: HistoryEntry; results: ArchivedResults | null };

const MARK: Record<ResultCell, string> = { right: '✓', partial: '½', wrong: '✗', none: '–' };
const fmt = (n: number) => formatPoints(n);
const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
const anchor = (i: number) => `q-${i}`;

function scrollToQuestion(e: MouseEvent, i: number) {
  e.preventDefault();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(anchor(i))?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

/** One finished game read back from the history: the scores board, then every question with who answered what. */
export function PlayedGame({ id, go }: { id: string; go: (page: AdminPage) => void }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  // the skeleton only after 300 ms, so a quick answer does not flash it
  const [slow, setSlow] = useState(false);
  const load = () => {
    setState({ kind: 'loading' });
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 300);
    void Promise.all([api.history(), api.historyResults(id)]).then(([list, results]) => {
      clearTimeout(timer);
      if (!list.ok) return setState({ kind: 'error' });
      const entry = list.data.find((g) => g.id === id);
      if (!entry) return setState({ kind: 'missing' });
      if (results.ok) return setState({ kind: 'ready', entry, results: results.data });
      setState(results.status === 404 && !entry.details ? { kind: 'ready', entry, results: null } : { kind: 'error' });
    });
    return () => clearTimeout(timer);
  };
  useEffect(load, [id]);

  const back = (
    <a className={s.back} href="/admin/history" onClick={(e) => { e.preventDefault(); go({ view: 'history' }); }}>
      {ta.played.back}
    </a>
  );
  if (state.kind !== 'ready') {
    return (
      <main className={s.single}>
        {back}
        {state.kind === 'loading' && slow && (
          <div className={s.skeleton} aria-busy="true" aria-label={t.loading}>
            <span style={{ width: '60%', height: '2.5rem' }} /><span style={{ width: '35%' }} /><span style={{ height: '12rem' }} />
          </div>
        )}
        {state.kind === 'missing' && <p className={s.notice}>{ta.played.notFound}</p>}
        {state.kind === 'error' && (
          <div className={s.errorBox}>
            <p className={s.alert} role="alert">{ta.played.error}</p>
            <button className="btn btn-secondary" type="button" onClick={load}>{t.picker.retry}</button>
          </div>
        )}
      </main>
    );
  }
  return <Ready entry={state.entry} results={state.results} back={back} go={go} />;
}

function Ready({ entry, results, back, go }: { entry: HistoryEntry; results: ArchivedResults | null; back: ReactNode; go: (page: AdminPage) => void }) {
  // the quiz may have been deleted since the game: no link to a missing page
  const [exists, setExists] = useState(false);
  useEffect(() => {
    let live = true;
    void api.quiz(entry.quizId).then((r) => live && setExists(r.ok));
    return () => void (live = false);
  }, [entry.quizId]);
  const [follow, setFollow] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const main = useRef<HTMLElement>(null);
  // the question in view is lit in the table of contents
  useEffect(() => {
    const root = main.current;
    if (!root || !results) return;
    const seen = new IntersectionObserver(
      (items) => {
        const top = items.filter((i) => i.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setCurrent(Number((top.target as HTMLElement).dataset.index));
      },
      { rootMargin: '0px 0px -60% 0px' },
    );
    root.querySelectorAll('[data-index]').forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [results]);

  const mode = entry.mode === 'teams' ? ta.history.teams : ta.history.solo;
  const head = (
    <>
      {back}
      <h1 className={s.h1}>{entry.quizTitle}</h1>
      <p className={s.meta}>{ta.played.meta(when(entry.playedAt), mode.toLowerCase(), entry.players.length)}</p>
      {exists && (
        <a className={s.quizLink} href={adminPath({ view: 'edit', id: entry.quizId })} onClick={(e) => { e.preventDefault(); go({ view: 'edit', id: entry.quizId }); }}>
          {ta.played.openQuiz}
        </a>
      )}
    </>
  );
  if (!results) {
    return (
      <main className={s.single}>
        {head}
        <div className={s.notice}>
          <p><strong>{ta.played.noDetailTitle}</strong></p>
          <p className={s.muted}>{ta.played.noDetail}</p>
          <ol className={`${s.plainRanking} num`}>
            {[...entry.players].sort((a, b) => a.rank - b.rank).map((p) => (
              <li key={`${p.rank}-${p.name}`}><span className={s.rk}>{p.rank}</span>{p.avatar} {p.name}<strong>{formatPoints(p.score)}</strong></li>
            ))}
          </ol>
        </div>
      </main>
    );
  }
  const followed = results.players.find((p) => p.id === follow) ?? null;
  return (
    <div className={s.layout}>
      <aside className={s.toc} aria-label={ta.played.tocLabel}>
        <p className={s.tocTitle}>{ta.played.toc(results.questions.length)}</p>
        <ol className="num">
          {results.questions.map((q, i) => {
            const rate = successRate(q);
            return (
              <li key={i}>
                <a href={`#${anchor(i)}`} aria-current={i === current ? 'true' : undefined} onClick={(e) => scrollToQuestion(e, i)}>
                  <span className={s.tocText}>{i + 1}. {q.title}</span>
                  <span className={s.meter} data-opinion={rate === null || undefined}>{rate !== null && <i style={{ width: `${Math.round(rate * 100)}%` }} />}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </aside>
      <main className={s.main} ref={main}>
        {head}
        <section className={s.board} aria-label={ta.played.boardLabel}>
          <div className={s.boardScroll}>
            <table className="num">
              <thead>
                <tr>
                  <th />
                  <th />
                  {results.questions.map((_, i) => <th key={i} scope="col">{i + 1}</th>)}
                  <th />
                </tr>
              </thead>
              <tbody>
                {results.players.map((p) => (
                  <tr key={p.id} data-lead={p.rank === 1 || undefined} data-dim={(follow !== null && follow !== p.id) || undefined}>
                    <td className={s.rk}>{p.rank}</td>
                    <td>
                      <button className={s.who} type="button" aria-pressed={follow === p.id} aria-label={ta.played.follow(p.name)} onClick={() => setFollow(follow === p.id ? null : p.id)}>
                        <span className={s.face}><Avatar emoji={p.avatar} size="fit" /></span>
                        <span className={s.name}>{p.name}</span>
                      </button>
                    </td>
                    {results.questions.map((q, i) => {
                      const cell = p.cells[i] ?? 'none';
                      const label = q.opinion ? ta.played.opinionCell(p.name, i + 1) : ta.played.cellLabel(p.name, i + 1, t.results.cell[cell] ?? cell);
                      return (
                        <td key={i}>
                          <a className={s.cell} href={`#${anchor(i)}`} data-cell={q.opinion ? 'opinion' : cell} aria-label={label} title={label} onClick={(e) => scrollToQuestion(e, i)}>
                            {q.opinion ? '' : MARK[cell]}
                          </a>
                        </td>
                      );
                    })}
                    <td className={s.score}>{formatPoints(p.score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={s.hint}>{ta.played.boardHint}</p>
        </section>
        {entry.mode === 'teams' && entry.teams.length > 0 && (
          <p className={`${s.titles} num`}>
            {ta.played.teams}
            {[...entry.teams].sort((a, b) => a.rank - b.rank).map((x) => `${x.rank}. ${x.name} ${formatPoints(x.score)}`).join(' · ')}
          </p>
        )}
        {results.titles.length > 0 && <p className={s.titles}>{results.titles.map((x, i) => <Title key={i} title={x} />)}</p>}

        {followed && (
          <div className={s.following}>
            <span className={s.chip}>
              <span className={s.chipFace}><Avatar emoji={followed.avatar} size="fit" /></span>
              {followed.name}
              <button type="button" aria-label={ta.played.stopFollowing(followed.name)} onClick={() => setFollow(null)}>✕</button>
            </span>
            <span className={s.followNote}>{ta.played.followNote}</span>
          </div>
        )}

        {results.questions.map((q, i) => {
          const answers = results.answers[i] ?? [];
          const type = ta.editor.types[q.type] ?? q.type;
          const score = q.opinion ? null : { right: q.right, total: q.total };
          return (
            <section key={i} id={anchor(i)} data-index={i} className={s.q} data-pic={q.media && q.media.type !== 'audio' ? true : undefined}>
              <div>
                <p className={s.kicker}>{ta.played.kicker(i + 1, type, score)}</p>
                <h2 className={s.h2}>{q.title}</h2>
                {q.correct && <p className={s.good}>{ta.played.good}<strong>{shownText(q.correct, fmt)}</strong></p>}
              </div>
              {q.media && q.media.type !== 'audio' && <div className={s.pic}><MediaThumb media={q.media} className={s.picMedia} /></div>}
              <div className={s.qBody}>
                {q.opinion && <OpinionTally opinion={q.opinion} />}
                <Answers answers={answers} opinion={q.opinion !== null} follow={follow} />
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}

function Title({ title }: { title: ResultsTitle }) {
  const [before, strong, after] =
    title.kind === 'hardest' ? ta.played.hardest(title.title, title.right, title.total)
    : title.kind === 'fastest' ? ta.played.fastest(title.name, formatSeconds(title.avgMs))
    : ta.played.streak(title.name, title.count);
  return <span>{before}<strong>{strong}</strong>{after}</span>;
}

/** Same answers together; on an opinion question this is « who said what », without right or wrong. */
function Answers({ answers, opinion, follow }: { answers: ResultsAnswer[]; opinion: boolean; follow: string | null }) {
  if (answers.length === 0) return <p className={s.muted}>{ta.played.nobody}</p>;
  const groups = answerGroups(answers, fmt);
  return (
    <ul className={s.answers} data-opinion={opinion || undefined}>
      {groups.map((g, k) => (
        <li key={k} className={s.ans} data-cell={opinion ? undefined : g.cell}>
          <span className={s.given}>
            {!opinion && <span className={s.mark} aria-hidden="true">{MARK[g.cell]}</span>}
            {g.label ?? (g.cell === 'none' && !opinion ? ta.played.noAnswer : g.each ? ta.played.byCell[g.cell] : opinion ? ta.played.voted : ta.played.noAnswer)}
            <span className={s.count}>{g.people.length}</span>
          </span>
          <span className={s.people}>
            {g.people.map((p) => (
              <span key={p.id} className={s.person} data-me={p.id === follow || undefined}>
                <span className={s.face}><Avatar emoji={p.avatar} size="fit" /></span>
                {p.name}
                {g.each && p.answer && ` · ${shownText(p.answer, fmt)}`}
                {!opinion && p.elapsedMs !== null && (
                  <small>{formatSeconds(p.elapsedMs)}{p.points > 0 && ` · ${formatPoints(p.points)} pts`}</small>
                )}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What an opinion question gave, as bars; a pin question shows every pin on its board. */
function OpinionTally({ opinion }: { opinion: OpinionShown }) {
  if (opinion.kind === 'pin') {
    const w = boardRatio(opinion.board) * 100;
    return (
      <div className={s.pinBoard} style={{ '--ratio': boardRatio(opinion.board) } as CSSProperties}>
        <img src={boardSrc(opinion.board)} alt="" />
        <svg viewBox={`0 0 ${w} 100`} aria-hidden="true">
          {opinion.pins.map((p, i) => <circle key={i} cx={p.x * w} cy={p.y * 100} r={1.6} />)}
        </svg>
      </div>
    );
  }
  const bars = opinionBars(opinion) ?? [];
  const max = Math.max(1, ...bars.map((b) => b.count));
  return (
    <div className={`${s.bars} num`}>
      {bars.map((b, i) => (
        <div key={i} className={s.bar}>
          <span className={s.barLabel}>{b.label}</span>
          <span className={s.meter}><i style={{ width: `${(b.count / max) * 100}%` }} /></span>
          <strong>{b.count}</strong>
        </div>
      ))}
    </div>
  );
}

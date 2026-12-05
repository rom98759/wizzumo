import { useState, type CSSProperties } from 'react';
import type { GameResults, OpinionShown, ResultCell, ResultsTarget } from '../../../../shared/protocol.ts';
import { formatPoints, formatSeconds } from '../../i18n/format.ts';
import { t } from '../../i18n/fr.ts';
import { formatValue } from '../../player/answer.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { groupAnswers, shownText } from '../results.ts';
import { FIT, fitLevel } from '../../ui/fit.ts';
import { MediaThumb } from './Media.tsx';
import { WordCloud } from './WordCloud.tsx';
import { ScaleBars } from './ScaleBars.tsx';
import { PostItWall } from './PostItWall.tsx';
import { Board, BoardSvg } from './Board.tsx';
import { boardRatio } from '../../../../shared/pin.ts';
import { Shape, ansColorVars } from '../../ui/Shape.tsx';
import s from './screens.module.css';

/** What a TV can show without scrolling; the remote and the titles still use everyone. */
const GRID_ROWS = 8;
const LIST_MAX = 12;
/** one line per player from here, two columns past DENSE_MAX: the whole room fits a TV, which cannot scroll */
const ROOMY_MAX = 5;
const DENSE_MAX = 8;
const GROUPS_SHOWN = 8;
/** past this, the grid's cells get smaller so every question still fits the width */
const MANY_QUESTIONS = 14;
const NAMES_SHOWN = 5;
const MARK: Record<ResultCell, string> = { right: '✓', partial: '≈', wrong: '✕', none: '–' };
type Show = (target: ResultsTarget) => void;

/** Many questions: just the number; a great many: only every fifth, so the labels never overlap. */
function headerLabel(n: number, count: number): string {
  if (count <= MANY_QUESTIONS) return t.results.q(n);
  if (count <= 2 * MANY_QUESTIONS + 2) return String(n);
  return n === 1 || n % 5 === 0 ? String(n) : '';
}

/** End of game: the whole game as a grid, or one question with what everybody answered. */
export function Results({ quizTitle, results, onShow }: { quizTitle: string; results: GameResults; onShow: Show }) {
  return results.focus ? <Focus results={results} focus={results.focus} onShow={onShow} /> : <Grid quizTitle={quizTitle} results={results} onShow={onShow} />;
}

function Grid({ quizTitle, results, onShow }: { quizTitle: string; results: GameResults; onShow: Show }) {
  const { questions, players, titles } = results;
  // opinion questions are pages of the walk-through, not columns: nobody was right or wrong
  const cols = questions.flatMap((q, i) => (q.opinion ? [] : [{ q, i }]));
  return (
    <main className={`${s.tv} ${s.resGrid}`}>
      <div className={s.resHead}>
        <h1 className={s.resTitle}>{t.results.title}</h1>
        <span className={s.resSub}>{t.results.sub(quizTitle, cols.length, players.length)}</span>
      </div>
      <div className={s.resBody}>
        <div className={s.resTableWrap}>
          <table className={`${s.resTable} num`} data-many={cols.length > MANY_QUESTIONS}>
            <colgroup>
              <col className={s.colRank} />
              <col className={s.colName} />
              {cols.map(({ i }) => <col key={i} />)}
              <col className={s.colPts} />
            </colgroup>
            <thead>
              <tr>
                <th /><th />
                {cols.map(({ q, i }) => (
                  <th key={i} scope="col">
                    <button className={s.resQ} type="button" aria-label={t.results.openQuestion(q.n ?? 0, q.title)} title={q.title} onClick={() => onShow(i)}>{headerLabel(q.n ?? 0, cols.length)}</button>
                  </th>
                ))}
                <th scope="col" className={s.resPtsHead}>{t.results.points}</th>
              </tr>
            </thead>
            <tbody>
              {players.slice(0, GRID_ROWS).map((p) => (
                <tr key={p.id} data-first={p.rank === 1}>
                  <td className={s.resRank}>{p.rank}</td>
                  <th scope="row" className={s.resName}><Avatar emoji={p.avatar} size="sm" /> {p.name}</th>
                  {cols.map(({ i }) => {
                    const c = p.cells[i] ?? 'none';
                    return <td key={i} className={s.resCell} data-cell={c} aria-label={t.results.cell[c]}>{MARK[c]}</td>;
                  })}
                  <td className={s.resPts}>{formatPoints(p.score)}</td>
                </tr>
              ))}
              {players.length > GRID_ROWS && (
                <tr>
                  <td />
                  <td colSpan={cols.length + 2} className={s.resMoreRow}>{t.results.morePlayers(players.length - GRID_ROWS)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td /><td />
                {cols.map(({ q, i }) => (
                  <td key={i} data-hard={q.right === 0} title={t.results.found(q.right, q.total)}>{cols.length > MANY_QUESTIONS ? q.right : t.results.found(q.right, q.total)}</td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        {titles.length > 0 && (
          <ul className={s.resTitles}>
            {titles.map((x) => (
              <li key={x.kind}>
                {x.kind === 'hardest' && (
                  <button className={s.resTitleBtn} type="button" onClick={() => onShow(x.question)}>
                    <b>{t.results.hardest}</b>
                    <strong className={s.clamp}>{t.results.q(questions[x.question]?.n ?? 0)} · {x.title}</strong>
                    <span>{t.results.hardestLine(x.right, x.total)}</span>
                  </button>
                )}
                {x.kind === 'fastest' && (
                  <div className={s.resTitleBtn}>
                    <b>{t.results.fastest}</b>
                    <strong><Avatar emoji={x.avatar} size="sm" /><span className={s.ellipsis}>{x.name}</span></strong>
                    <span>{t.results.fastestLine(formatSeconds(x.avgMs))}</span>
                  </div>
                )}
                {x.kind === 'wrongStreak' && (
                  <div className={s.resTitleBtn}>
                    <b>{t.results.streak}</b>
                    <strong><Avatar emoji={x.avatar} size="sm" /><span className={s.ellipsis}>{x.name}</span></strong>
                    <span>{t.results.streakLine(x.count)}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Keys keys={t.results.gridKeys} />
    </main>
  );
}

function Focus({ results, focus, onShow }: { results: GameResults; focus: NonNullable<GameResults['focus']>; onShow: Show }) {
  const q = results.questions[focus.question]!;
  const count = results.questions.length;
  const label = (x: GameResults['questions'][number]) => (x.opinion ? `${t.results.opinion[x.opinion.kind]} : ${x.title}` : t.results.openQuestion(x.n ?? 0, x.title));
  return (
    <main className={`${s.tv} ${s.resFocus}`}>
      <div className={s.resTop}>
        <span>{t.results.focusTop(focus.question + 1, count)}</span>
        <span className={s.resDots}>
          {results.questions.map((x, i) => (
            <button key={i} type="button" className={s.resDot} data-opinion={x.opinion !== null} aria-current={i === focus.question} aria-label={label(x)} onClick={() => onShow(i)} />
          ))}
        </span>
      </div>
      <div className={s.resCard}>
        <div className={s.resAsk}>
          <div className={s.resKickRow}>
            <MediaThumb media={q.media} className={s.resThumb} />
            <p className={s.resKicker}>{q.opinion ? t.results.opinion[q.opinion.kind] : t.results.questionN(q.n ?? 0)}</p>
          </div>
          <h1 className={s.resQuestion} data-fit={fitLevel(q.title, FIT.resultsQuestion)}>{q.title}</h1>
          {q.correct && (
            <p className={s.resRight} data-fit={fitLevel(shownText(q.correct, formatValue), FIT.resultsAnswer)}><span aria-hidden="true">✓</span> <span className="sr-only">{t.results.answer} :</span>{shownText(q.correct, formatValue)}</p>
          )}
          {q.opinion ? (
            <p className={`${s.resStat} num`}><strong>{t.results.found(q.opinion.voters, q.total)}</strong> {t.results.answeredLong}</p>
          ) : (
            <p className={`${s.resStat} num`}><strong>{t.results.found(q.right, q.total)}</strong> {t.results.foundLong}</p>
          )}
        </div>
        {q.opinion ? <OpinionPanel key={focus.question} opinion={q.opinion} answers={focus.answers} /> : <Answers answers={focus.answers} />}
      </div>
      <div className={s.resNav}>
        <button className="btn btn-secondary btn-lg" type="button" onClick={() => onShow(focus.question === 0 ? 'grid' : focus.question - 1)}>← {t.results.prev}</button>
        <button className="btn btn-ghost btn-lg" type="button" onClick={() => onShow('grid')}>{t.results.grid}</button>
        <button className="btn btn-primary btn-lg" type="button" onClick={() => onShow(focus.question + 1 >= count ? 'grid' : focus.question + 1)}>{t.results.next} →</button>
        <Keys keys={t.results.keys} />
      </div>
    </main>
  );
}

/** The tally of an opinion question, or who said what: one button switches between the two. */
function OpinionPanel({ opinion, answers }: { opinion: OpinionShown; answers: NonNullable<GameResults['focus']>['answers'] }) {
  const [who, setWho] = useState(false);
  return (
    <div className={s.resOpinion}>
      {who ? <Answers answers={answers} opinion /> : <Opinion opinion={opinion} />}
      <button className="btn btn-secondary" type="button" aria-pressed={who} onClick={() => setWho(!who)}>{who ? t.results.seeTally : t.results.seeWho}</button>
    </div>
  );
}

function Answers({ answers, opinion = false }: { answers: NonNullable<GameResults['focus']>['answers']; opinion?: boolean }) {
  const fastest = answers.find((a) => a.cell === 'right' || a.cell === 'partial');
  if (answers.length > LIST_MAX) {
    const groups = groupAnswers(answers, formatValue);
    const shown = groups.length > GROUPS_SHOWN ? groups.slice(0, GROUPS_SHOWN - 1) : groups;
    return (
      <ul className={s.resAnswers} data-density="dense">
        {shown.map((g) => (
          <li key={`${g.cell}${g.text}`} data-cell={g.cell} className={s.resGroup}>
            <span className={s.resGiven}>{g.text ?? t.results.noAnswer}</span>
            <span className={`${s.resCount} num`}>{t.results.players(g.names.length)}</span>
            <span className={s.resNames}>{g.names.slice(0, NAMES_SHOWN).join(', ')}{g.names.length > NAMES_SHOWN ? ` ${t.results.moreNames(g.names.length - NAMES_SHOWN)}` : ''}</span>
            {!opinion && <span className={s.resMark} aria-label={t.results.cell[g.cell]}>{MARK[g.cell]}</span>}
          </li>
        ))}
        {shown.length < groups.length && <li className={s.resMore}>{t.results.moreAnswers(groups.length - shown.length)}</li>}
      </ul>
    );
  }
  const density = answers.length <= ROOMY_MAX ? 'roomy' : answers.length <= DENSE_MAX ? 'dense' : 'two';
  return (
    <ul className={s.resAnswers} data-density={density} data-opinion={opinion}>
      {answers.map((a) => (
        <li key={a.id} data-cell={a.cell}>
          <span className={s.resWho}><Avatar emoji={a.avatar} size="sm" /><span className={s.ellipsis}>{a.name}</span></span>
          <span className={s.resGiven} title={a.answer ? shownText(a.answer, formatValue) : undefined}>{a.answer ? shownText(a.answer, formatValue) : t.results.noAnswer}</span>
          {density !== 'two' && (
            <span className={`${s.resMeta} num`}>
              {a.elapsedMs !== null && formatSeconds(a.elapsedMs)}
              {a === fastest && <em> · {t.results.fastestPill}</em>}
            </span>
          )}
          {!opinion && <span className={s.resMark} aria-label={t.results.cell[a.cell]}>{MARK[a.cell]}</span>}
        </li>
      ))}
    </ul>
  );
}

/** An opinion question: the tally only, never who said what. */
function Opinion({ opinion }: { opinion: OpinionShown }) {
  if (opinion.kind === 'scale') return <ScaleBars scale={opinion.scale} low={opinion.low} high={opinion.high} counts={opinion.counts} narrow />;
  if (opinion.kind === 'brainstorm') {
    // ranked: the wall is laid out in rank order, the most voted note first
    return <PostItWall mode="result" still ratio={2} ideas={opinion.ideas.map((i, id) => ({ id, text: i.text, votes: i.votes, by: i.authors }))} />;
  }
  if (opinion.kind === 'pin') {
    const w = boardRatio(opinion.board) * 100;
    return (
      <div className={s.resCloud}>
        <Board board={opinion.board}>
          <BoardSvg board={opinion.board}>
            {opinion.pins.map((p, i) => <circle key={i} className={s.pinDot} cx={p.x * w} cy={p.y * 100} r={1.6} />)}
          </BoardSvg>
        </Board>
      </div>
    );
  }
  if (opinion.kind === 'cloud') {
    return <div className={s.resCloud}>{opinion.words.length > 0 ? <WordCloud words={opinion.words} /> : <p className={s.hintBig}>{t.results.noWords}</p>}</div>;
  }
  const max = Math.max(1, ...opinion.counts);
  const top = Math.max(...opinion.counts);
  return (
    <ul className={`${s.resPoll} num`}>
      {opinion.options.map((o, i) => {
        const n = opinion.counts[i] ?? 0;
        return (
          <li key={i} style={ansColorVars(i)} data-top={n > 0 && n === top}>
            <Shape index={i} className={s.resPollShape} />
            <span className={s.resPollText}>{o}</span>
            <span className={s.resPollCount}>{n}<span className="sr-only"> {t.results.votes(n)}</span></span>
            <span className={s.resPollTrack} aria-hidden="true"><span style={{ '--w': n / max } as CSSProperties} /></span>
          </li>
        );
      })}
    </ul>
  );
}

function Keys({ keys }: { keys: readonly (readonly [string, string])[] }) {
  return (
    <p className={s.resKeys} aria-hidden="true">
      {keys.map(([k, what]) => (
        <span key={k}><kbd>{k}</kbd> {what}</span>
      ))}
    </p>
  );
}

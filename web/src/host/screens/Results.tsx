import type { GameResults, ResultCell, ResultsTarget } from '../../../../shared/protocol.ts';
import { formatPoints, formatSeconds } from '../../i18n/format.ts';
import { t } from '../../i18n/fr.ts';
import { formatValue } from '../../player/answer.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { groupAnswers, shownText } from '../results.ts';
import { FIT, fitLevel } from '../../ui/fit.ts';
import { MediaThumb } from './Media.tsx';
import s from './screens.module.css';

/** What a TV can show without scrolling; the remote and the titles still use everyone. */
const GRID_ROWS = 8;
const LIST_MAX = 12;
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
  return (
    <main className={`${s.tv} ${s.resGrid}`}>
      <div className={s.resHead}>
        <h1 className={s.resTitle}>{t.results.title}</h1>
        <span className={s.resSub}>{t.results.sub(quizTitle, questions.length, players.length)}</span>
      </div>
      <div className={s.resBody}>
        <div className={s.resTableWrap}>
          <table className={`${s.resTable} num`} data-many={questions.length > MANY_QUESTIONS}>
            <colgroup>
              <col className={s.colRank} />
              <col className={s.colName} />
              {questions.map((_, i) => <col key={i} />)}
              <col className={s.colPts} />
            </colgroup>
            <thead>
              <tr>
                <th /><th />
                {questions.map((q, i) => (
                  <th key={i} scope="col">
                    <button className={s.resQ} type="button" aria-label={t.results.openQuestion(q.n, q.title)} title={q.title} onClick={() => onShow(i)}>{headerLabel(q.n, questions.length)}</button>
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
                  {p.cells.map((c, i) => (
                    <td key={i} className={s.resCell} data-cell={c} aria-label={t.results.cell[c]}>{MARK[c]}</td>
                  ))}
                  <td className={s.resPts}>{formatPoints(p.score)}</td>
                </tr>
              ))}
              {players.length > GRID_ROWS && (
                <tr>
                  <td />
                  <td colSpan={questions.length + 2} className={s.resMoreRow}>{t.results.morePlayers(players.length - GRID_ROWS)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td /><td />
                {questions.map((q, i) => (
                  <td key={i} data-hard={q.right === 0} title={t.results.found(q.right, q.total)}>{questions.length > MANY_QUESTIONS ? q.right : t.results.found(q.right, q.total)}</td>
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
  const fastest = focus.answers.find((a) => a.cell === 'right' || a.cell === 'partial');
  return (
    <main className={`${s.tv} ${s.resFocus}`}>
      <div className={s.resTop}>
        <span>{t.results.focusTop(focus.question + 1, count)}</span>
        <span className={s.resDots}>
          {results.questions.map((x, i) => (
            <button key={i} type="button" className={s.resDot} aria-current={i === focus.question} aria-label={t.results.openQuestion(x.n, x.title)} onClick={() => onShow(i)} />
          ))}
        </span>
      </div>
      <div className={s.resCard}>
        <div className={s.resAsk}>
          <MediaThumb media={q.media} className={s.resThumb} />
          <p className={s.resKicker}>{t.results.questionN(q.n)}</p>
          <h1 className={s.resQuestion} data-fit={fitLevel(q.title, FIT.resultsQuestion)}>{q.title}</h1>
          <p className={s.resRight} data-fit={fitLevel(shownText(q.correct, formatValue), FIT.resultsAnswer)}><span aria-hidden="true">✓</span> <span className="sr-only">{t.results.answer} :</span>{shownText(q.correct, formatValue)}</p>
          <p className={`${s.resStat} num`}><strong>{t.results.found(q.right, q.total)}</strong> {t.results.foundLong}</p>
        </div>
        {focus.answers.length > LIST_MAX ? (
          <ul className={s.resAnswers}>
            {groupAnswers(focus.answers, formatValue).map((g) => (
              <li key={`${g.cell}${g.text}`} data-cell={g.cell} className={s.resGroup}>
                <span className={s.resGiven}>{g.text ?? t.results.noAnswer}</span>
                <span className={`${s.resCount} num`}>{t.results.players(g.names.length)}</span>
                <span className={s.resNames}>{g.names.slice(0, NAMES_SHOWN).join(', ')}{g.names.length > NAMES_SHOWN ? ` ${t.results.moreNames(g.names.length - NAMES_SHOWN)}` : ''}</span>
                <span className={s.resMark} aria-label={t.results.cell[g.cell]}>{MARK[g.cell]}</span>
              </li>
            ))}
          </ul>
        ) : (
        <ul className={s.resAnswers}>
          {focus.answers.map((a) => (
            <li key={a.id} data-cell={a.cell}>
              <span className={s.resWho}><Avatar emoji={a.avatar} size="sm" /><span className={s.ellipsis}>{a.name}</span></span>
              <span className={s.resGiven}>{a.answer ? shownText(a.answer, formatValue) : t.results.noAnswer}</span>
              <span className={`${s.resMeta} num`}>
                {a.elapsedMs !== null && formatSeconds(a.elapsedMs)}
                {a === fastest && <em> · {t.results.fastestPill}</em>}
              </span>
              <span className={s.resMark} aria-label={t.results.cell[a.cell]}>{MARK[a.cell]}</span>
            </li>
          ))}
        </ul>
        )}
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

function Keys({ keys }: { keys: readonly (readonly [string, string])[] }) {
  return (
    <p className={s.resKeys} aria-hidden="true">
      {keys.map(([k, what]) => (
        <span key={k}><kbd>{k}</kbd> {what}</span>
      ))}
    </p>
  );
}

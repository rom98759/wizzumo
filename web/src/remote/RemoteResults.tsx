import type { GameResults, ResultsTarget } from '../../../shared/protocol.ts';
import { formatSeconds } from '../i18n/format.ts';
import { t } from '../i18n/fr.ts';
import { formatValue } from '../player/answer.ts';
import { shownText } from '../host/results.ts';
import { Avatar } from '../ui/Avatar.tsx';
import s from './remote.module.css';

const MARK = { right: '✓', partial: '≈', wrong: '✕', none: '–' } as const;

/** On the podium, the remote picks what the TV shows: the grid, or one question and everybody's answers. */
export function RemoteResults({ results, onShow }: { results: GameResults; onShow: (show: ResultsTarget) => void }) {
  const focus = results.focus;
  if (!focus) {
    return (
      <section className={s.tally} aria-label={t.results.title}>
        <h2 className={s.label}>{t.results.title}</h2>
        <ul className={s.resList}>
          {results.questions.map((q, i) => (
            <li key={i}>
              <button type="button" onClick={() => onShow(i)}>
                <span className={`${s.resN} num`}>{q.opinion ? t.results.opinion[q.opinion.kind] : t.results.q(q.n ?? 0)}</span>
                <span className={s.voteText}>{q.title}</span>
                {q.opinion ? (
                  <span className={`${s.voteCount} num`}>{t.results.found(q.opinion.voters, q.total)}</span>
                ) : (
                  <span className={`${s.voteCount} num`} data-hard={q.right === 0}>{t.results.found(q.right, q.total)}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  const q = results.questions[focus.question]!;
  return (
    <section className={s.tally} aria-label={q.opinion ? t.results.opinion[q.opinion.kind] : t.results.questionN(q.n ?? 0)}>
      <h2 className={s.label}>{t.results.focusTop(focus.question + 1, results.questions.length)}</h2>
      <p className={s.question}>{q.title}</p>
      {q.correct && <p className={s.resRight}>✓ {shownText(q.correct, formatValue)}</p>}
      {q.opinion?.kind === 'poll' && (
        <ul className={s.who}>
          {q.opinion.options.map((o, i) => (
            <li key={i}><span className={s.voteText}>{o}</span><strong className="num">{q.opinion?.kind === 'poll' ? q.opinion.counts[i] : 0}</strong></li>
          ))}
        </ul>
      )}
      {q.opinion?.kind === 'brainstorm' && <p className={s.voteText}>{q.opinion.ideas.slice(0, 12).map((i) => `${i.text} (${i.votes})`).join(' · ') || t.results.noIdeas}</p>}
      {q.opinion?.kind === 'cloud' && <p className={s.voteText}>{q.opinion.words.slice(0, 12).map((w) => `${w.text} (${w.count})`).join(' · ') || t.results.noWords}</p>}
      <ul className={s.who}>
        {focus.answers.map((a) => (
          <li key={a.id} data-status={a.cell === 'none' ? 'waiting' : a.cell}>
            <Avatar emoji={a.avatar} size="sm" />
            <span className={s.voteText}>{a.name} · <strong>{a.answer ? shownText(a.answer, formatValue) : t.results.noAnswer}</strong>{a.elapsedMs !== null && <small className="num"> {formatSeconds(a.elapsedMs)}</small>}</span>
            <span className={s.whoMark} aria-label={t.results.cell[a.cell]}>{MARK[a.cell]}</span>
          </li>
        ))}
      </ul>
      <div className={s.row}>
        <button className="btn btn-secondary" type="button" onClick={() => onShow(focus.question === 0 ? 'grid' : focus.question - 1)}>← {t.results.prevShort}</button>
        <button className="btn btn-ghost" type="button" onClick={() => onShow('grid')}>{t.results.grid}</button>
      </div>
    </section>
  );
}

import { useRef, useState, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import type { MediaLayout, MediaPlace } from '../../../../shared/media.ts';
import { slideShape } from '../../host/slideShape.ts';
import { Placed, useMediaLayout } from '../../host/screens/Placed.tsx';
import { WordCloud } from '../../host/screens/WordCloud.tsx';
import { PostItWall } from '../../host/screens/PostItWall.tsx';
import { ScaleBars } from '../../host/screens/ScaleBars.tsx';
import { scaleSample } from '../preview.ts';
import { Board, BoardSvg } from '../../host/screens/Board.tsx';
import { boardRatio, onMap, radiusOnBoard } from '../../../../shared/pin.ts';
import { FIT, fitLevel, longest, questionFit } from '../../ui/fit.ts';
import { isOpinion, type ContentSlide, type Question } from '../../../../shared/quiz.ts';
import { listItems } from '../../../../shared/content.ts';
import { ContentText } from '../../host/screens/ContentText.tsx';
import { cardOf } from '../sidePanel.ts';
import { cardName } from '../TypePicker.tsx';
import { LIMITS, type ValidationIssue } from '../../../../shared/validation.ts';
import sc from '../../host/screens/screens.module.css';
import { t } from '../../i18n/fr.ts';
import { ta } from '../../i18n/frAdmin.ts';
import { cards } from '../../i18n/editorCards.ts';
import { Shape, tileVars } from '../../ui/Shape.tsx';
import { fieldError } from '../editor.ts';
import { InlineNumber, InlineText } from './InlineText.tsx';
import { MediaThumb, SoundIcon } from '../MediaPicker.tsx';
import { listAdd, listMove, listRemove, listSet, toggleCorrect } from './model.ts';
import c from './canvas.module.css';

type Patch = (changes: Record<string, unknown>) => void;
export type SlideProps = {
  q: Question;
  index: number;
  total: number;
  issues: ValidationIssue[];
  patch: Patch;
  readOnly?: boolean;
  onImage?: () => void;
};

const LIST_MIN = { options: 2, accepted: 1, items: 3 } as const;
const LIST_MAX = { options: 6, accepted: LIMITS.openAccepted, items: 6 } as const;

/**
 * The TV screen of one slide, built from the game's own styles, with every text typed in place.
 * `readOnly` draws the same slide for the thumbnails.
 */
export function TvSlide(props: SlideProps) {
  const { q, index, total, readOnly } = props;
  const err = (field: string) => fieldError(props.issues, index, field);
  const name = (field: string) => `questions.${index}.${field}`;
  const pointsNote = q.type === 'content' || isOpinion(q) || q.points === 1 ? '' : ` · ${ta.editor.pointsOptions[q.points]}`;
  const place = useMediaLayout(q.media, slideShape(q));
  // while the picture is dragged: the zone under the pointer (null = none yet)
  const [drag, setDrag] = useState<MediaPlace | null | false>(false);
  const media = (layout: MediaLayout | 'none', slot: (child: ReactNode) => ReactNode, onRatio: (r: number) => void) => (
    <SlideMedia {...props} layout={layout} slot={slot} onRatio={onRatio} onDrag={setDrag} />
  );

  return (
    <div className={`${c.tv} ${readOnly ? c.readOnly : ''}`}>
      {q.type === 'content' ? (
        <div className={`${sc.tv} ${sc.contentGrid} ${c.screen}`} data-layout={place.layout}>
          <div className={`${sc.meta} num`}><span>{t.progress(index + 1, total)}</span><span>{cardName(cardOf(q))}</span></div>
          <Placed
            media={q.media}
            place={place}
            text={<ContentFields {...props} q={q} />}
            editing={media}
          />
          {drag !== false && <Zones over={drag} />}
        </div>
      ) : (
        <div className={`${sc.tv} ${sc.qGrid} ${c.screen}`} data-layout={place.layout}>
          <div className={`${sc.meta} num`}>
            <span>{t.progress(index + 1, total)}</span>
            <span>{cardName(cardOf(q))}{pointsNote}</span>
          </div>
          <Placed
            media={q.media}
            place={place}
            text={
              <>
                <h1 className={sc.q} data-fit={questionFit(q.question, 'options' in q ? q.options.length : 0)}>
                  <InlineText
                    readOnly={readOnly}
                    name={name('question')}
                    label={q.type === 'true_false' ? ta.editor.statement : ta.editor.question}
                    placeholder={q.type === 'true_false' ? ta.editor.statementPlaceholder : ta.editor.questionPlaceholder}
                    maxLength={LIMITS.question}
                    value={q.question}
                    error={err('question')}
                    onChange={(v) => props.patch({ question: v })}
                  />
                </h1>
                {!q.media && !readOnly && q.type !== 'pin' && <AddMedia onImage={props.onImage} />}
              </>
            }
            below={<Answers {...props} />}
            editing={media}
          />
          <div className={sc.timer} aria-hidden="true">
            <div className={sc.timerTrack}><div className={sc.timerFill} /></div>
            <span className={`${sc.timerS} num`}>{q.timeLimit}</span>
          </div>
          {drag !== false && <Zones over={drag} />}
        </div>
      )}
    </div>
  );
}

function AddMedia({ onImage }: { onImage?: () => void }) {
  return <button className={c.addImage} type="button" onClick={onImage}>{ta.editor.addImage}</button>;
}

/** Past this many pixels the pointer drags the picture instead of clicking it. */
const DRAG_PX = 6;
const zoneAt = (x: number, y: number) => ((document.elementFromPoint(x, y)?.closest('[data-zone]') as HTMLElement | null)?.dataset.zone as MediaPlace | undefined) ?? null;

/**
 * The slide's media in the editor. A click opens the picker; a drag shows the zones of the slide
 * and dropping on one sets where the media goes (the settings column has the same choices as buttons).
 */
function SlideMedia({ q, readOnly, onImage, patch, layout, slot, onRatio, onDrag }: SlideProps & {
  layout: MediaLayout | 'none';
  slot: (child: ReactNode) => ReactNode;
  onRatio: (r: number) => void;
  onDrag: (over: MediaPlace | null | false) => void;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const press = useRef<{ x: number; y: number; dragging: boolean; over: MediaPlace | null } | null>(null);
  const moved = useRef(false);
  const m = q.media;
  if (!m) return null;
  if (broken === m.url) {
    // the message itself opens the picker: a broken media is fixed where it is seen
    const msg = readOnly ? <p className={c.mediaBroken}>{ta.media.broken}</p> : <button className={`${c.addImage} ${c.mediaBroken}`} type="button" onClick={onImage}>{ta.media.brokenFix}</button>;
    return layout === 'full' ? msg : slot(msg);
  }
  const full = layout === 'full';
  const canDrag = !readOnly && m.type !== 'audio';
  const drag = canDrag
    ? {
        onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
          if (e.button !== 0) return;
          press.current = { x: e.clientX, y: e.clientY, dragging: false, over: null };
          moved.current = false;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // a pointer that is already gone: the drag simply ends with it
          }
        },
        onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
          const p = press.current;
          if (!p) return;
          if (!p.dragging && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_PX) return;
          p.dragging = true;
          moved.current = true;
          const over = zoneAt(e.clientX, e.clientY);
          if (over !== p.over || !p.dragging) p.over = over;
          onDrag(over);
        },
        onPointerUp: () => {
          const p = press.current;
          press.current = null;
          if (!p?.dragging) return;
          onDrag(false);
          if (p.over && p.over !== m.place) patch({ media: { ...m, place: p.over } });
        },
        onPointerCancel: () => {
          press.current = null;
          onDrag(false);
        },
      }
    : {};
  const button = (
    <Act
      ro={readOnly}
      className={`${c.mediaBtn} ${full ? `${sc.mediaFull} ${c.mediaBtnFull}` : ''}`}
      type="button"
      tabIndex={readOnly ? -1 : 0}
      aria-label={ta.media.change}
      title={canDrag ? ta.media.dragHint : undefined}
      data-drag={canDrag}
      onClick={() => (moved.current ? (moved.current = false) : onImage?.())}
      {...drag}
    >
      {m.type === 'audio' ? (
        <span className={sc.sound}>
          <SoundIcon />
          <span className={sc.soundLabel}>{t.tv.listen}</span>
          <span className={sc.soundTrack} aria-hidden="true" />
        </span>
      ) : (
        <MediaThumb media={m} className={sc.media} onRatio={onRatio} onBroken={() => setBroken(m.url)} />
      )}
    </Act>
  );
  // straight on the picture: taking it off should not need the settings column
  const remove = !readOnly && (
    <button className={`${c.mediaRemove} ${full ? c.mediaRemoveFull : ''}`} type="button" aria-label={ta.media.remove} title={ta.media.remove} onClick={() => patch({ media: null })}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  );
  return full ? (
    <>
      {button}
      {remove}
    </>
  ) : (
    slot(
      <div className={c.mediaWrap}>
        {button}
        {remove}
      </div>,
    )
  );
}

/** Where the picture can be dropped, drawn over the slide while it is dragged. */
function Zones({ over }: { over: MediaPlace | null }) {
  const zone = (place: MediaPlace) => (
    <div className={c.zone} data-zone={place} data-place={place} data-hot={over === place}>
      {ta.media.places[place]}
    </div>
  );
  return (
    <div className={c.zones} aria-hidden="true">
      {zone('top')}
      {zone('left')}
      {zone('full')}
      {zone('right')}
      {zone('auto')}
    </div>
  );
}

function Answers(props: SlideProps) {
  const { q, index, readOnly, patch } = props;
  const err = (field: string) => fieldError(props.issues, index, field);
  const name = (field: string) => `questions.${index}.${field}`;

  switch (q.type) {
    case 'quiz':
    case 'poll': {
      const correct = q.type === 'quiz' ? q.correct : [];
      return (
        <div className={c.answersWrap}>
          <div className={sc.answers} data-fit={fitLevel(longest(q.options), FIT.tvAnswers)}>
            {q.options.map((o, i) => (
              <div key={i} className={`${sc.ans} ${c.ans}`} style={tileVars(i)} data-tile="tv" data-ok={q.type === 'quiz' && q.correct.length > 0 ? correct.includes(i) : undefined}>
                <Shape index={i} className={sc.shape} />
                <InlineText readOnly={readOnly} className={c.ansText} name={name(`options.${i}`)} label={ta.editor.option(i + 1)} placeholder={ta.editor.option(i + 1)} maxLength={LIMITS.option} value={o} error={err(`options.${i}`)} onChange={(v) => patch({ options: listSet(q.options, i, v) })} />
                {q.type === 'quiz' && (
                  <Act ro={readOnly} className={c.tick} type="button" aria-pressed={correct.includes(i)} aria-label={`${ta.editor.correct} : ${ta.editor.option(i + 1)}`} title={ta.editor.correct} onClick={() => patch({ correct: toggleCorrect(q.correct, i) })}>
                    <Check />
                  </Act>
                )}
                {q.options.length > LIST_MIN.options && (
                  <Act ro={readOnly} className={c.remove} type="button" aria-label={`${ta.editor.remove} : ${ta.editor.option(i + 1)}`} title={ta.editor.remove} onClick={() => patch(q.type === 'quiz' ? { ...renamed(listRemove(q.options, q.correct, i)) } : { options: listRemove(q.options, [], i).values })}>
                    <Cross />
                  </Act>
                )}
              </div>
            ))}
            {q.options.length < LIST_MAX.options && !readOnly && (
              <button className={c.addTile} type="button" onClick={() => patch({ options: listAdd(q.options) })}>+ {ta.editor.addOption}</button>
            )}
          </div>
          <ListError message={err('options') ?? err('correct')} readOnly={readOnly} />
        </div>
      );
    }
    case 'true_false':
      return (
        <div className={sc.answers}>
          {(['Vrai', 'Faux'] as const).map((label, i) => (
            <Act ro={readOnly} key={label} type="button" className={`${sc.ans} ${c.ans} ${c.tfAns}`} style={tileVars(i)} data-tile="tv" data-ok={q.correct === i} aria-pressed={q.correct === i} aria-label={`${ta.editor.correct} : ${label}`} onClick={() => patch({ correct: i })}>
              <Shape index={i} className={sc.shape} />
              <span className={c.ansText}>{label}</span>
              <span className={c.tick} aria-hidden="true"><Check /></span>
            </Act>
          ))}
        </div>
      );
    case 'slider': {
      const range = q.max - q.min;
      const pct = (v: number) => (range > 0 && Number.isFinite(v) ? Math.min(100, Math.max(0, ((v - q.min) / range) * 100)) : 50);
      return (
        <div className={sc.ruler}>
          <p className={`${sc.rulerAnswer} ${c.target}`}>
            <InlineNumber readOnly={readOnly} name={name('correct')} label={ta.editor.target} value={q.correct} error={err('correct')} onChange={(v) => patch({ correct: v })} />
            <InlineText readOnly={readOnly} className={c.unit} name={name('unit')} label={ta.editor.unit} placeholder={ta.editor.unitPlaceholder} maxLength={LIMITS.unit} value={q.unit} error={err('unit')} onChange={(v) => patch({ unit: v })} />
          </p>
          <div className={sc.rulerTrack}>
            <div className={sc.rulerZone} style={{ left: `${pct(q.correct - q.margin)}%`, right: `${100 - pct(q.correct + q.margin)}%` }} />
          </div>
          <div className={sc.rulerEnds}>
            <InlineNumber readOnly={readOnly} name={name('min')} label={ta.editor.min} value={q.min} error={err('min')} onChange={(v) => patch({ min: v })} />
            <InlineNumber readOnly={readOnly} name={name('max')} label={ta.editor.max} value={q.max} error={err('max')} onChange={(v) => patch({ max: v })} />
          </div>
          <ListError message={err('min') ?? err('max') ?? err('correct') ?? err('step') ?? err('margin')} readOnly={readOnly} />
        </div>
      );
    }
    case 'open':
      return (
        <div className={sc.openReveal}>
          <p className={c.caption}>{ta.editor.accepted}</p>
          <ul className={c.chips}>
            {q.accepted.map((a, i) => (
              <li key={i} className={c.chip}>
                <InlineText readOnly={readOnly} name={name(`accepted.${i}`)} label={ta.editor.acceptedOne(i + 1)} placeholder={ta.editor.acceptedPlaceholder} maxLength={LIMITS.openAnswer} value={a} error={err(`accepted.${i}`)} onChange={(v) => patch({ accepted: listSet(q.accepted, i, v) })} />
                {q.accepted.length > LIST_MIN.accepted && (
                  <Act ro={readOnly} className={c.removeInline} type="button" aria-label={`${ta.editor.remove} : ${ta.editor.acceptedOne(i + 1)}`} title={ta.editor.remove} onClick={() => patch({ accepted: listRemove(q.accepted, [], i).values })}><Cross /></Act>
                )}
              </li>
            ))}
            {q.accepted.length < LIST_MAX.accepted && !readOnly && (
              <li><button className={c.addChip} type="button" onClick={() => patch({ accepted: listAdd(q.accepted) })}>+ {ta.editor.addAccepted}</button></li>
            )}
          </ul>
          <ListError message={err('accepted')} readOnly={readOnly} />
        </div>
      );
    case 'pin': {
      const tx = q.target.x * boardRatio(q.board) * 100;
      const ty = q.target.y * 100;
      // a click on the board puts the right answer there
      const place = (e: PointerEvent<HTMLDivElement>) => {
        if (readOnly || q.opinion) return;
        const r = e.currentTarget.getBoundingClientRect();
        const clamp = (v: number) => Math.min(1, Math.max(0, v));
        patch({ target: { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) } });
      };
      return (
        <div className={c.pinEdit} data-fill>
          <Board board={q.board} className={c.pinBoard}>
            {q.opinion ? (
              // an opinion: no right answer, only where the players will pin
              <BoardSvg board={q.board}>
                {cards.pinSample.map(([x, y], i) => <circle key={i} className={sc.pinDot} opacity="0.5" cx={x * boardRatio(q.board) * 100} cy={y * 100} r={1.6} />)}
              </BoardSvg>
            ) : (
              <>
                <div className={c.pinClick} onPointerDown={place} role={readOnly ? undefined : 'button'} aria-label={readOnly ? undefined : ta.editor.pinPlace} />
                <BoardSvg board={q.board}>
                  <circle className={sc.pinZone} cx={tx} cy={ty} r={radiusOnBoard(q.board, q.radius) * 100} />
                  <circle className={sc.pinTarget} cx={tx} cy={ty} r={1.4} />
                </BoardSvg>
              </>
            )}
          </Board>
          {!readOnly && q.board.kind === 'image' && (
            <button className={c.mediaRemove} type="button" aria-label={ta.editor.pinRemoveImage} title={ta.editor.pinRemoveImage} onClick={() => patch(onMap('france'))}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          )}
          {!readOnly && <p className={c.caption}>{q.opinion ? cards.pinOpinionHint : ta.editor.pinHint}</p>}
          <ListError message={err('target') ?? err('board.url')} readOnly={readOnly} />
        </div>
      );
    }
    case 'scale':
      // what the TV will look like once the players have voted: made-up votes, faded, with a caption
      return (
        <div className={c.cloudSample} data-fill>
          <ScaleBars scale={q.scale} low={q.low} high={q.high} counts={scaleSample(q.scale)} />
          <p className={c.caption}>{ta.editor.scaleHint}</p>
        </div>
      );
    case 'brainstorm':
      // what the TV will look like once the players have voted: made-up ideas and votes, faded, with a caption
      return (
        <div className={c.cloudSample} data-fill>
          <PostItWall mode="result" still ideas={ta.editor.ideaSample.map(([text, votes], id) => ({ id, text, votes: q.votes === 0 ? 0 : votes }))} />
          <p className={c.caption}>{q.votes === 0 ? cards.openOpinionHint : ta.editor.brainstormHint}</p>
        </div>
      );
    case 'word_cloud':
      // what the TV will look like once the players have typed: a sample cloud, faded, with a caption
      return (
        <div className={c.cloudSample} data-fill>
          <WordCloud words={ta.editor.cloudSample.map(([text, count]) => ({ text, count }))} />
          <p className={c.caption}>{ta.editor.cloudHint}</p>
        </div>
      );
    case 'order':
      return (
        <div className={c.answersWrap}>
          <p className={c.caption}>{ta.editor.items}</p>
          <ol className={sc.orderList}>
            {q.items.map((item, i) => (
              <li key={i} className={c.orderItem}>
                <span className="num">{i + 1}</span>
                <InlineText readOnly={readOnly} className={c.ansText} name={name(`items.${i}`)} label={ta.editor.item(i + 1)} placeholder={ta.editor.item(i + 1)} maxLength={LIMITS.option} value={item} error={err(`items.${i}`)} onChange={(v) => patch({ items: listSet(q.items, i, v) })} />
                <span className={c.rowTools}>
                  <Act ro={readOnly} className={c.removeInline} type="button" disabled={i === 0} aria-label={`${ta.editor.moveUp} : ${ta.editor.item(i + 1)}`} title={ta.editor.moveUp} onClick={() => patch({ items: listMove(q.items, i, -1) })}>↑</Act>
                  <Act ro={readOnly} className={c.removeInline} type="button" disabled={i === q.items.length - 1} aria-label={`${ta.editor.moveDown} : ${ta.editor.item(i + 1)}`} title={ta.editor.moveDown} onClick={() => patch({ items: listMove(q.items, i, 1) })}>↓</Act>
                  {q.items.length > LIST_MIN.items && (
                    <Act ro={readOnly} className={c.removeInline} type="button" aria-label={`${ta.editor.remove} : ${ta.editor.item(i + 1)}`} title={ta.editor.remove} onClick={() => patch({ items: listRemove(q.items, [], i).values })}><Cross /></Act>
                  )}
                </span>
              </li>
            ))}
          </ol>
          {q.items.length < LIST_MAX.items && !readOnly && (
            <button className={c.addChip} type="button" onClick={() => patch({ items: listAdd(q.items) })}>+ {ta.editor.addItem}</button>
          )}
          <ListError message={err('items')} readOnly={readOnly} />
        </div>
      );
  }
}

const renamed = (r: { values: string[]; correct: number[] }) => ({ options: r.values, correct: r.correct });

function ListError({ message, readOnly }: { message: string | undefined; readOnly: boolean | undefined }) {
  if (!message || readOnly) return null;
  return <p className={c.slideError} role="alert">{message}</p>;
}

const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);
const Cross = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
);

/** A real button on the editable slide, a plain span on a thumbnail (which is itself a button). */
function Act({ ro, children, ...rest }: { ro: boolean | undefined; 'data-ok'?: boolean; 'data-drag'?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  if (ro) return <span className={rest.className} style={rest.style} aria-pressed={rest['aria-pressed']} data-ok={rest['data-ok']}>{children}</span>;
  return <button {...rest}>{children}</button>;
}

/** The words of an information slide, typed in place, in the slide's own layout. */
function ContentFields(props: SlideProps & { q: ContentSlide }) {
  const { q, index, readOnly } = props;
  const err = (field: string) => fieldError(props.issues, index, field);
  const name = (field: string) => `questions.${index}.${field}`;
  const layout = q.layout ?? 'classic';
  const p = cards.layoutFields[layout];
  const title = <InlineText readOnly={readOnly} name={name('title')} label={p.title} placeholder={p.title} maxLength={LIMITS.contentTitle} value={q.title} error={err('title')} onChange={(v) => props.patch({ title: v })} />;
  const body = <InlineText readOnly={readOnly} multiline name={name('body')} label={p.body} placeholder={p.body} maxLength={LIMITS.body} value={q.body} error={err('body')} onChange={(v) => props.patch({ body: v })} />;
  // a bulleted slide is typed point by point; the points are the lines of `body`
  const lines = readOnly ? listItems(q.body) : q.body === '' ? [''] : q.body.split('\n');
  const setLines = (next: string[]) => props.patch({ body: next.join('\n') });
  // a new point gets the cursor, like a new line in a text editor
  const addAt = (at: number) => {
    setLines([...lines.slice(0, at), '', ...lines.slice(at)]);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`textarea[aria-label="${cards.bulletN(at + 1)}"]`)?.focus());
  };
  const items = lines.map((line, i) => (
    <span key={i} className={c.bullet}>
      <InlineText readOnly={readOnly} name={name('body')} label={cards.bulletN(i + 1)} placeholder={cards.bulletPlaceholder} maxLength={LIMITS.body} value={line} onChange={(v) => setLines(lines.map((l, j) => (j === i ? v : l)))} onEnter={() => q.body.length < LIMITS.body && addAt(i + 1)} />
      {lines.length > 1 && (
        <Act ro={readOnly} className={c.removeInline} type="button" aria-label={`${ta.editor.remove} : ${cards.bulletN(i + 1)}`} title={ta.editor.remove} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Cross /></Act>
      )}
    </span>
  ));
  const after = readOnly ? null : (
    <>
      {layout === 'list' && q.body.length < LIMITS.body && <button className={c.addChip} type="button" onClick={() => addAt(lines.length)}>+ {cards.addBullet}</button>}
      {!q.media && <AddMedia onImage={props.onImage} />}
    </>
  );
  return <ContentText layout={layout} title={title} body={body} items={items} fit={fitLevel(q.title, FIT.tvQuestion)} after={after} />;
}

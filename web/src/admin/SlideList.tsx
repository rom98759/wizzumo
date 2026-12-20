import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState, type ReactNode } from 'react';
import type { Question } from '../../../shared/quiz.ts';
import type { ThemeId } from '../../../shared/themes.ts';
import { themeAttrs } from '../ui/themeLook.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { ta } from '../i18n/frAdmin.ts';
import { Scaled } from './canvas/Scaled.tsx';
import { TvSlide } from './canvas/TvSlide.tsx';
import { TypePicker } from './TypePicker.tsx';
import type { CardId } from './sidePanel.ts';
import { useConfirmFocus } from './useConfirmFocus.ts';
import s from './editor.module.css';

const THUMB_W = 168;
const noop = () => {};

/**
 * Real miniatures of the slides; drag (or arrows + space) to reorder, "+ Diapo" opens the type grid and adds a slide
 * of the chosen type. The chosen slide's actions are on its miniature and in a bar that stays at the bottom;
 * deleting always asks first, in that bar.
 */
export function SlideList({ questions, theme, dark, selected, issues, onSelect, onMove, onAdd, onDuplicate, onDelete, onFold }: {
  questions: Question[];
  theme: ThemeId;
  dark: boolean;
  selected: number;
  issues: Map<number, ValidationIssue[]>;
  onSelect: (i: number) => void;
  onMove: (from: number, to: number) => void;
  onAdd: (card: CardId) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  onFold: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const askDelete = (i: number) => {
    onSelect(i);
    setAsking(true);
  };
  // A small drag threshold keeps a plain click a selection.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = questions.map((_, i) => `slide-${i}`);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };
  return (
    <nav className={s.slides} aria-label={ta.editor.slides}>
      <div className={s.panelHead}>
        <h2 className={s.panelTitle}>{ta.editor.slides}</h2>
        <FoldButton side="left" label={ta.editor.foldSlides} onClick={onFold} />
      </div>
      {questions.length === 0 && <p className={s.help}>{ta.editor.noSlides}</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className={s.thumbs}>
            {questions.map((q, i) => (
              <Thumb key={ids[i]} id={ids[i]!} theme={theme} dark={dark} q={q} index={i} total={questions.length} selected={i === selected} problems={issues.get(i)?.length ?? 0} onSelect={() => { setAsking(false); onSelect(i); }} onDuplicate={() => onDuplicate(i)} onDelete={() => askDelete(i)} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <TypePicker value={null} side="right" onPick={onAdd} />
      {questions.length > 0 && (
        <SlideActions
          index={selected}
          total={questions.length}
          asking={asking}
          onAsk={setAsking}
          onMove={(dir) => onMove(selected, selected + dir)}
          onDuplicate={() => onDuplicate(selected)}
          onDelete={() => { setAsking(false); onDelete(selected); }}
        />
      )}
    </nav>
  );
}

function Thumb({ id, theme, dark, q, index, total, selected, problems, onSelect, onDuplicate, onDelete }: { id: string; theme: ThemeId; dark: boolean; q: Question; index: number; total: number; selected: boolean; problems: number; onSelect: () => void; onDuplicate: () => void; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const text = (q.type === 'content' ? q.title || q.body : q.question).trim();
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={s.thumbItem} data-dragging={isDragging}>
      <span className={`${s.thumbNum} num`} aria-hidden="true">{index + 1}</span>
      <div className={s.thumbBox} data-selected={selected}>
      <button
        type="button"
        className={s.thumb}
        aria-current={selected ? 'true' : undefined}
        aria-label={`${index + 1}. ${ta.editor.types[q.type]} : ${text || ta.editor.emptySlide}${q.keepPlace ? ` (${ta.editor.keptPlace})` : ''}${problems ? ` (${ta.editor.issues(problems)})` : ''}`}
        data-bad={problems > 0}
        onClick={onSelect}
        {...attributes}
        {...listeners}
      >
        <Scaled w={1280} h={720} width={THUMB_W}>
          <div aria-hidden="true" className={s.thumbFrame} {...themeAttrs(theme, dark)}>
            <TvSlide q={q} index={index} total={total} issues={[]} patch={noop} readOnly />
          </div>
        </Scaled>
        {q.keepPlace && <span className={s.thumbLock} title={ta.editor.keptPlace}><LockIcon /></span>}
        {problems > 0 && <span className={s.thumbBad}>{ta.editor.issues(problems)}</span>}
      </button>
      <div className={s.thumbTools}>
        <button className={s.thumbTool} type="button" aria-label={`${ta.editor.duplicate} ${index + 1}`} title={ta.editor.duplicate} onClick={onDuplicate}><Icon d={COPY} /></button>
        <button className={s.thumbTool} type="button" aria-label={`${ta.editor.delete} ${index + 1}`} title={ta.editor.delete} data-danger onClick={onDelete}><Icon d={BIN} /></button>
      </div>
      </div>
    </li>
  );
}

export function FoldButton({ side, label, onClick, open = true }: { side: 'left' | 'right'; label: string; onClick: () => void; open?: boolean }) {
  // The chevron points the way the panel will move.
  const toLeft = (side === 'left') === open;
  return (
    <button className="btn btn-ghost btn-sm btn-icon" type="button" aria-label={label} title={label} aria-expanded={open} onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={toLeft ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
      </svg>
    </button>
  );
}

/** A padlock: the slide keeps its number when the questions are shuffled. */
export function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

const COPY = 'M9 9h10v10H9zM5 15V5h10';
const BIN = 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3';
const UP = 'M12 19V5m-6 6 6-6 6 6';
const DOWN = 'M12 5v14m-6-6 6 6 6-6';

function Icon({ d }: { d: string }): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Under the list, for the chosen slide: move, duplicate, delete (which asks first, in place). */
function SlideActions({ index, total, asking, onAsk, onMove, onDuplicate, onDelete }: {
  index: number;
  total: number;
  asking: boolean;
  onAsk: (on: boolean) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const focus = useConfirmFocus(asking);
  if (asking) {
    return (
      <div className={`${s.slideBar} ${s.confirm}`} role="group" aria-label={ta.editor.deleteAsk}>
        <span>{ta.editor.deleteAsk}</span>
        <div className={s.inlineBtns}>
          <button className="btn btn-danger btn-sm" type="button" onClick={onDelete}>{ta.admin.delete}</button>
          <button ref={focus.cancel} className="btn btn-secondary btn-sm" type="button" onClick={() => onAsk(false)}>{ta.editor.cancel}</button>
        </div>
      </div>
    );
  }
  return (
    <div className={s.slideBar} role="group" aria-label={ta.editor.slideActions(index + 1)}>
      <div className={s.slideMove}>
        <button className="btn btn-secondary btn-sm btn-icon" type="button" disabled={index === 0} aria-label={ta.editor.slideUp} title={ta.editor.slideUp} onClick={() => onMove(-1)}><Icon d={UP} /></button>
        <button className="btn btn-secondary btn-sm btn-icon" type="button" disabled={index === total - 1} aria-label={ta.editor.slideDown} title={ta.editor.slideDown} onClick={() => onMove(1)}><Icon d={DOWN} /></button>
        <span className={`${s.slideWhere} num`}>{index + 1} / {total}</span>
      </div>
      <button className="btn btn-secondary btn-sm" type="button" title={ta.editor.duplicate} onClick={onDuplicate}>{ta.editor.duplicateShort}</button>
      <button ref={focus.ask} className={`btn btn-ghost btn-sm ${s.deleteBtn}`} type="button" title={ta.editor.delete} onClick={() => onAsk(true)}>{ta.editor.deleteShort}</button>
    </div>
  );
}

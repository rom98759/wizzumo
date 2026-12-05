import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Question, QuestionType } from '../../../shared/quiz.ts';
import type { ThemeId } from '../../../shared/themes.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { ta } from '../i18n/frAdmin.ts';
import { Scaled } from './canvas/Scaled.tsx';
import { TvSlide } from './canvas/TvSlide.tsx';
import { TypePicker } from './TypePicker.tsx';
import type { CardId } from './sidePanel.ts';
import s from './editor.module.css';

const THUMB_W = 168;
const noop = () => {};

/** Real miniatures of the slides; drag (or arrows + space) to reorder, "+ Diapo" opens the type grid and adds a slide of the chosen type. */
export function SlideList({ questions, theme, selected, issues, onSelect, onMove, onAdd, onFold }: {
  questions: Question[];
  theme: ThemeId;
  selected: number;
  issues: Map<number, ValidationIssue[]>;
  onSelect: (i: number) => void;
  onMove: (from: number, to: number) => void;
  onAdd: (card: CardId) => void;
  onFold: () => void;
}) {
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
              <Thumb key={ids[i]} id={ids[i]!} theme={theme} q={q} index={i} total={questions.length} selected={i === selected} problems={issues.get(i)?.length ?? 0} onSelect={() => onSelect(i)} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <TypePicker value={null} side="right" onPick={onAdd} />
    </nav>
  );
}

function Thumb({ id, theme, q, index, total, selected, problems, onSelect }: { id: string; theme: ThemeId; q: Question; index: number; total: number; selected: boolean; problems: number; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const text = (q.type === 'content' ? q.title || q.body : q.question).trim();
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={s.thumbItem} data-dragging={isDragging}>
      <span className={`${s.thumbNum} num`} aria-hidden="true">{index + 1}</span>
      <button
        type="button"
        className={s.thumb}
        aria-current={selected ? 'true' : undefined}
        aria-label={`${index + 1}. ${ta.editor.types[q.type]} : ${text || ta.editor.emptySlide}${problems ? ` (${ta.editor.issues(problems)})` : ''}`}
        data-bad={problems > 0}
        onClick={onSelect}
        {...attributes}
        {...listeners}
      >
        <Scaled w={1280} h={720} width={THUMB_W}>
          <div aria-hidden="true" className={s.thumbFrame} data-theme={theme}>
            <TvSlide q={q} index={index} total={total} issues={[]} patch={noop} readOnly />
          </div>
        </Scaled>
        {problems > 0 && <span className={s.thumbBad}>{ta.editor.issues(problems)}</span>}
      </button>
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

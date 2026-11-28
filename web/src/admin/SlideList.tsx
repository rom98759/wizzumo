import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState } from 'react';
import type { Question, QuestionType } from '../../../shared/quiz.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { TYPE_ORDER } from './SettingsPanel.tsx';
import s from './editor.module.css';

const excerpt = (q: Question) => (q.type === 'content' ? q.title || q.body : q.question).trim();

export function SlideList({ questions, selected, issues, onSelect, onMove, onAdd }: {
  questions: Question[];
  selected: number;
  issues: Map<number, ValidationIssue[]>;
  onSelect: (i: number) => void;
  onMove: (from: number, to: number) => void;
  onAdd: (type: QuestionType) => void;
}) {
  const [adding, setAdding] = useState(false);
  // A small drag threshold keeps a plain click a selection; arrows + space reorder from the keyboard.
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
    <nav className={s.slides} aria-label={t.editor.slides}>
      <h2 className={s.panelTitle}>{t.editor.slides}</h2>
      {questions.length === 0 && <p className={s.help}>{t.editor.noSlides}</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className={s.thumbs}>
            {questions.map((q, i) => (
              <Thumb key={ids[i]} id={ids[i]!} q={q} index={i} selected={i === selected} problems={issues.get(i)?.length ?? 0} onSelect={() => onSelect(i)} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      {adding ? (
        <div className={s.addMenu} role="group" aria-label={t.editor.addLabel}>
          {TYPE_ORDER.map((type) => (
            <button key={type} className="btn btn-ghost btn-sm" type="button" onClick={() => { setAdding(false); onAdd(type); }}>
              {t.editor.types[type]}
            </button>
          ))}
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setAdding(false)}>{t.editor.cancel}</button>
        </div>
      ) : (
        <button className={`btn btn-secondary btn-sm ${s.addBtn}`} type="button" aria-expanded={false} onClick={() => setAdding(true)}>
          + {t.editor.add}
        </button>
      )}
    </nav>
  );
}

function Thumb({ id, q, index, selected, problems, onSelect }: { id: string; q: Question; index: number; selected: boolean; problems: number; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const text = excerpt(q);
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={s.thumbItem} data-dragging={isDragging}>
      <button
        type="button"
        className={s.thumb}
        aria-current={selected ? 'true' : undefined}
        data-bad={problems > 0}
        onClick={onSelect}
        {...attributes}
        {...listeners}
      >
        <span className={`${s.thumbNum} num`}>{index + 1}</span>
        <span className={s.thumbBody}>
          <span className={s.thumbType}>{t.editor.types[q.type]}</span>
          <span className={s.thumbText}>{text || t.editor.emptySlide}</span>
          {problems > 0 && <span className={s.thumbBad}>{t.editor.issues(problems)}</span>}
        </span>
      </button>
    </li>
  );
}

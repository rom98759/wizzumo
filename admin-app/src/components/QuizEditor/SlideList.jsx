import { useState } from 'react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import SlideListItem from './SlideListItem.jsx';
import SlideContextMenu from './SlideContextMenu.jsx';

export default function SlideList({ questions, selectedIndex, dispatch }) {
  const [menu, setMenu] = useState(null); // { x, y, index }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const ids = questions.map((_, i) => `slide-${i}`);

  function handleDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromIndex = ids.indexOf(active.id);
    const toIndex = ids.indexOf(over.id);
    if (fromIndex === -1 || toIndex === -1) return;
    dispatch({ type: 'REORDER_QUESTIONS', fromIndex, toIndex });
  }

  return (
    <div className="editor-left">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="slide-list">
            {questions.map((q, i) => (
              <SlideListItem
                key={ids[i]}
                id={ids[i]}
                question={q}
                index={i}
                selected={i === selectedIndex}
                onSelect={() => dispatch({ type: 'SELECT_QUESTION', index: i })}
                onOpenMenu={(x, y, index) => setMenu({ x, y, index })}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <button type="button" className="secondary add-slide-btn" onClick={() => dispatch({ type: 'ADD_QUESTION' })}>
        ➕ Ajouter une slide
      </button>

      {menu && (
        <SlideContextMenu
          x={menu.x}
          y={menu.y}
          canMoveUp={menu.index > 0}
          canMoveDown={menu.index < questions.length - 1}
          onDuplicate={() => dispatch({ type: 'DUPLICATE_QUESTION', index: menu.index })}
          onDelete={() => dispatch({ type: 'REMOVE_QUESTION', index: menu.index })}
          onMoveUp={() => dispatch({ type: 'REORDER_QUESTIONS', fromIndex: menu.index, toIndex: menu.index - 1 })}
          onMoveDown={() => dispatch({ type: 'REORDER_QUESTIONS', fromIndex: menu.index, toIndex: menu.index + 1 })}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}

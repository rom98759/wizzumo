import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import SlidePreview from '../../shared/components/SlidePreview.jsx';
import { THUMB_SCALE } from '../../shared/utils/slideCanvas.js';
import { hasMissingCorrectAnswer } from '../../utils/validation.js';

export default function SlideListItem({ id, question, index, selected, onSelect, onOpenMenu }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const warning = hasMissingCorrectAnswer(question);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`slide-item ${selected ? 'selected' : ''} ${warning ? 'warning' : ''}`}
      onClick={onSelect}
      onContextMenu={(e) => { e.preventDefault(); onOpenMenu(e.clientX, e.clientY, index); }}
    >
      <div className="slide-thumb" {...attributes} {...listeners}>
        <span className="slide-number">{index + 1}</span>
        {warning && (
          <span className="slide-warning-badge" title="Aucune bonne réponse sélectionnée">⚠️</span>
        )}
        <div className="slide-thumb-inner" style={{ transform: `scale(${THUMB_SCALE})` }}>
          <SlidePreview question={question} />
        </div>
      </div>
      <button
        type="button"
        className="slide-menu-btn"
        aria-label="Options de la slide"
        onClick={(e) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          onOpenMenu(rect.left, rect.bottom, index);
        }}
      >
        ⋮
      </button>
    </div>
  );
}

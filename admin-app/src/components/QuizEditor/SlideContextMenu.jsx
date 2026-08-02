import { useEffect } from 'react';

export default function SlideContextMenu({ x, y, canMoveUp, canMoveDown, onDuplicate, onDelete, onMoveUp, onMoveDown, onClose }) {
  useEffect(() => {
    function handleOutside() { onClose(); }
    function handleKey(e) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('click', handleOutside);
    document.addEventListener('contextmenu', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('click', handleOutside);
      document.removeEventListener('contextmenu', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  return (
    <div className="slide-context-menu" style={{ top: y, left: x }} onClick={(e) => e.stopPropagation()}>
      <button type="button" onClick={() => { onDuplicate(); onClose(); }}>📋 Dupliquer</button>
      <button type="button" disabled={!canMoveUp} onClick={() => { onMoveUp(); onClose(); }}>▲ Déplacer vers le haut</button>
      <button type="button" disabled={!canMoveDown} onClick={() => { onMoveDown(); onClose(); }}>▼ Déplacer vers le bas</button>
      <button type="button" className="danger" onClick={() => { onDelete(); onClose(); }}>🗑️ Supprimer</button>
    </div>
  );
}

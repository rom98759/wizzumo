import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ta } from '../i18n/frAdmin.ts';
import { PANEL_MAX, PANEL_MIN } from './sidePanel.ts';
import s from './side.module.css';

const STEP = 16;

/**
 * The panel next to the rail: a title with a close cross, a body that scrolls, an optional footer that stays put,
 * and a grip on its left edge (drag, or ←/→) that asks for a new width; the caller clamps it.
 */
export function SidePanel({ title, width, overlay, onWidth, onClose, footer, children }: {
  title: string;
  width: number;
  overlay: boolean;
  onWidth: (width: number) => void;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, width };
  };
  // the panel is on the right: moving the grip to the left makes it wider
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) onWidth(drag.current.width + drag.current.x - e.clientX);
  };
  const onUp = () => {
    drag.current = null;
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    onWidth(width + (e.key === 'ArrowLeft' ? STEP : -STEP));
  };
  return (
    <aside className={s.panel} data-overlay={overlay} style={{ width }} aria-label={title}>
      <div
        className={s.grip}
        role="separator"
        aria-orientation="vertical"
        aria-label={ta.editor.resizePanel}
        aria-valuemin={PANEL_MIN}
        aria-valuemax={PANEL_MAX}
        aria-valuenow={width}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      />
      <div className={s.panelHead}>
        <h2 className={s.panelTitle}>{title}</h2>
        <button className="btn btn-ghost btn-sm btn-icon" type="button" aria-label={ta.editor.closePanel} title={ta.editor.closePanel} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className={s.panelBody}>{children}</div>
      {footer && <div className={s.panelFoot}>{footer}</div>}
    </aside>
  );
}

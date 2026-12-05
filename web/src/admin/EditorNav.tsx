import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/fr.ts';
import type { AdminPage } from '../router.ts';
import s from './editor.module.css';

const PAGES: { page: AdminPage; href: string; label: string }[] = [
  { page: { view: 'list' }, href: '/admin', label: t.admin.navQuizzes },
  { page: { view: 'games' }, href: '/admin/games', label: t.admin.navGames },
  { page: { view: 'history' }, href: '/admin/history', label: t.admin.navHistory },
];

/** « ← Mes quiz », with a small menu beside it to reach the other admin pages without leaving through the list. */
export function EditorNav({ go }: { go: (page: AdminPage) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const link = (p: (typeof PAGES)[number], className: string, text: string) => (
    <a
      className={className}
      href={p.href}
      onClick={(e) => {
        e.preventDefault();
        go(p.page);
      }}
    >
      {text}
    </a>
  );
  return (
    <div className={s.nav} ref={box}>
      {link(PAGES[0]!, 'btn btn-ghost btn-sm', `← ${t.editor.back}`)}
      <button ref={toggle} className="btn btn-ghost btn-sm btn-icon" type="button" aria-expanded={open} aria-controls="editor-nav" aria-label={t.editor.otherPages} title={t.editor.otherPages} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <ul id="editor-nav" className={s.navMenu}>
          {PAGES.slice(1).map((p) => (
            <li key={p.href}>{link(p, s.navItem!, p.label)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

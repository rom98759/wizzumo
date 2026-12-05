import type { ReactNode } from 'react';
import { ta } from '../i18n/frAdmin.ts';
import type { Tool } from './sidePanel.ts';
import s from './side.module.css';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const ICONS: Record<Tool, ReactNode> = {
  props: (
    <Icon>
      <path d="M5 5v14M12 5v14M19 5v14" />
      <circle cx="5" cy="9" r="2" fill="var(--surface)" />
      <circle cx="12" cy="15" r="2" fill="var(--surface)" />
      <circle cx="19" cy="8" r="2" fill="var(--surface)" />
    </Icon>
  ),
  themes: (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="8.5" cy="10" r="1" />
      <circle cx="12" cy="7.5" r="1" />
      <circle cx="15.5" cy="10" r="1" />
    </Icon>
  ),
  issues: (
    <Icon>
      <path d="M12 4 21 20H3z" />
      <path d="M12 10v4M12 17h.01" />
    </Icon>
  ),
  help: (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01" />
    </Icon>
  ),
};

const TOP: readonly Tool[] = ['props', 'themes', 'issues'];

/** The strip of tools on the right edge: one panel open at a time, a second click on the open tool closes it. */
export function SideRail({ tool, issues, onTool }: { tool: Tool | null; issues: number; onTool: (t: Tool) => void }) {
  const button = (id: Tool, className = '') => {
    const name = ta.editor.tools[id];
    const count = id === 'issues' ? issues : 0;
    return (
      <button
        key={id}
        type="button"
        className={`${s.tool} ${className}`}
        aria-pressed={tool === id}
        aria-label={count > 0 ? `${name} : ${ta.editor.issues(count)}` : name}
        onClick={() => onTool(id)}
      >
        {count > 0 && <span className={`${s.badge} num`} aria-hidden="true">{count}</span>}
        {ICONS[id]}
        <span aria-hidden="true">{name}</span>
      </button>
    );
  };
  return (
    <nav className={s.rail} aria-label={ta.editor.toolsLabel}>
      {TOP.map((id) => button(id))}
      {button('help', s.bottom)}
    </nav>
  );
}

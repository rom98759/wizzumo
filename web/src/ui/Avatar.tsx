import s from './avatar.module.css';

export function Avatar({ emoji, size = 'md' }: { emoji: string; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return <span className={`${s.av} ${s[size]}`} aria-hidden="true">{emoji}</span>;
}

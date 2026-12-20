import type { Question } from '../../../shared/quiz.ts';
import type { ThemeId } from '../../../shared/themes.ts';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { useAllThemeStyles } from '../ui/useTheme.ts';
import { themeAttrs } from '../ui/themeLook.ts';
import { Pills } from './SettingsPanel.tsx';
import { Scaled } from './canvas/Scaled.tsx';
import { TvSlide } from './canvas/TvSlide.tsx';
import { THEME_GROUPS, themeColumns } from './sidePanel.ts';
import s from './theme.module.css';

const noop = () => {};
// panel padding (16 + 16) and the gaps between cards (8)
const CHROME = 32;
const GAP = 8;

/** Every theme drawn with the slide being edited, so a choice is seen before it is made. */
export function ThemePanel({ q, index, total, theme, dark, width, onTheme, onDark }: {
  q: Question;
  index: number;
  total: number;
  theme: ThemeId;
  dark: boolean;
  width: number;
  onTheme: (id: ThemeId) => void;
  onDark: (dark: boolean) => void;
}) {
  const ready = useAllThemeStyles(true);
  const columns = themeColumns(width);
  const card = Math.floor((width - CHROME - GAP * (columns - 1) - 1) / columns);
  return (
    <div className={s.themes}>
      <Pills label={ta.editor.look} value={dark ? 'dark' : 'light'} options={['light', 'dark'] as const} format={(v) => ta.editor.looks[v]} onChange={(v) => onDark(v === 'dark')} />
      {THEME_GROUPS.map((g) => (
        <section key={g.id} className={s.group} aria-label={ta.editor.themeGroups[g.id]}>
          <h3 className={s.groupTitle}>{ta.editor.themeGroups[g.id]}</h3>
          <div className={s.cards} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {g.themes.map((id) => (
              <button key={id} type="button" className={s.card} aria-pressed={id === theme} onClick={() => onTheme(id)}>
                <span className={s.preview} style={{ height: Math.round((card * 9) / 16) }}>
                  {ready.has(id) && (
                    <Scaled w={1280} h={720} width={card}>
                      <div aria-hidden="true" className={s.frame} {...themeAttrs(id, dark)}>
                        <TvSlide q={q} index={index} total={total} issues={[]} patch={noop} readOnly />
                      </div>
                    </Scaled>
                  )}
                </span>
                <span className={s.name}>{ta.editor.themeCard[id] ?? t.themes[id]}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

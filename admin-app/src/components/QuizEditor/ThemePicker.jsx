import { THEMES } from '../../shared/themes.js';

export default function ThemePicker({ themeId, onChange, compact = false }) {
  return (
    <div className={`theme-picker ${compact ? 'compact' : ''}`}>
      {!compact && <label>Thème</label>}
      <div className="theme-swatches">
        {THEMES.map((t) => (
          <button
            type="button"
            key={t.id}
            className={`theme-swatch ${themeId === t.id ? 'selected' : ''}`}
            style={{ background: t.colors.primary }}
            aria-pressed={themeId === t.id}
            title={t.label}
            onClick={() => onChange(t.id)}
          >
            {compact ? '' : t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

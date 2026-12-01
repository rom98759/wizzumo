import { isDoodle } from '../../../shared/doodle.ts';
import { PLAYER_COLORS } from '../../../shared/avatars.ts';
import { parseDressed } from '../../../shared/dressed.ts';
import { t } from '../i18n/fr.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { PartsPicker } from './LazyPartsPicker.tsx';
import s from './player.module.css';

/** Character (a dressed-up animal or a drawing) and colour, with a live preview; used when joining and in the lobby. */
export function ProfilePicker({ avatar, color, name, locked = false, preview = true, onAvatar, onColor, onDraw }: {
  avatar: string;
  color: string;
  name?: string | undefined;
  locked?: boolean;
  /** the lobby already shows a big avatar above, so it turns this one off */
  preview?: boolean;
  onAvatar: (a: string) => void;
  onColor: (c: string) => void;
  onDraw: () => void;
}) {
  const drawn = isDoodle(avatar);
  const look = parseDressed(avatar);
  const drawLabel = look ? (look.ink ? t.profile.redrawOver : t.profile.drawOver) : drawn ? t.profile.redraw : t.profile.draw;
  return (
    <div className={s.profile}>
      {preview && (
        <div className={s.previewRow}>
          <Avatar emoji={avatar} size="xl" color={color} />
          {name && <span className={s.previewName}>{name}</span>}
        </div>
      )}
      <fieldset className={s.avatarField}>
        <legend>{t.profile.avatar}</legend>
        <PartsPicker avatar={avatar} locked={locked} onAvatar={onAvatar} />
        <button className={`btn btn-secondary ${s.drawBtn}`} type="button" disabled={locked} aria-pressed={drawn} onClick={onDraw}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
          {drawLabel}
        </button>
        {locked && <p className={s.hint} role="status">{t.profile.locked}</p>}
      </fieldset>
      <fieldset className={s.avatarField}>
        <legend>{t.profile.color}</legend>
        <div className={s.swatches}>
          {PLAYER_COLORS.map((c) => (
            <button key={c} type="button" className={s.swatch} style={{ background: c }} aria-pressed={c === color} aria-label={t.profile.colorNames[c] ?? c} onClick={() => onColor(c)} />
          ))}
        </div>
      </fieldset>
    </div>
  );
}

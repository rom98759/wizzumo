import { t } from '../../i18n/fr.ts';
import s from './screens.module.css';

export function Paused() {
  return (
    <div className={s.paused}>
      <p className={s.pausedTitle}>{t.status.paused}</p>
      <p className={s.factSub}>{t.tv.pausedHint}</p>
    </div>
  );
}

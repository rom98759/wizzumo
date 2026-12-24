import type { JoinInfo } from '../../../shared/protocol.ts';
import { displayUrl, spacedCode } from '../host/joinBase.ts';
import { QrCode } from '../host/QrCode.tsx';
import { t } from '../i18n/fr.ts';
import s from './remote.module.css';

/** What someone arriving late needs: the TV only shows it in the waiting room. */
export function JoinCode({ code, join, asks }: { code: string; join: JoinInfo | null; /** a newcomer has to be accepted here */ asks: boolean }) {
  return (
    <section className={s.joinCard} aria-label={t.remote.joinTitle}>
      <span className={s.label}>{t.remote.joinTitle}</span>
      <p className={`${s.joinCode} num`} aria-label={t.lobby.codeLabel(code)}>{spacedCode(code)}</p>
      {join && (
        <>
          <p className={s.joinUrl}>{displayUrl(join.joinUrl)}</p>
          <QrCode qr={join.qr} shape="square" label={t.lobby.qrAlt} />
        </>
      )}
      {asks && <p className={s.muted}>{t.remote.joinAsks}</p>}
    </section>
  );
}

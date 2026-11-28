import { useState, type FormEvent } from 'react';
import { t } from '../i18n/fr.ts';
import { emitAck, type KClient } from '../net/client.ts';
import { Field } from '../ui/Field.tsx';
import { AVATARS, PLAYER_COLORS, joinErrorField, normalizeCode, randomOf, validateJoin } from './join.ts';
import { Phone } from './Phone.tsx';
import s from './player.module.css';

type Errors = { code?: string | undefined; name?: string | undefined; form?: string | undefined };

export function Join({ socket, initialCode, notice, onJoined }: {
  socket: KClient;
  initialCode: string | null;
  notice: string | null;
  onJoined: (code: string, playerId: string, token: string) => void;
}) {
  const [code, setCode] = useState(normalizeCode(initialCode ?? ''));
  const [name, setName] = useState(() => localStorage.getItem('kl:name') ?? '');
  const [avatar, setAvatar] = useState<string>(() => randomOf(AVATARS));
  const [errors, setErrors] = useState<Errors>(notice ? { form: notice } : {});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const local = validateJoin({ code, name });
    setErrors(local);
    if (local.code || local.name) return;
    setBusy(true);
    const r = await emitAck(socket, 'player:join', { code, name: name.trim(), avatar, color: randomOf(PLAYER_COLORS) });
    setBusy(false);
    if (!r.ok) {
      const { field, message } = joinErrorField(r.error);
      return setErrors({ [field]: message });
    }
    localStorage.setItem('kl:name', name.trim());
    onJoined(code, r.playerId, r.token);
  }

  return (
    <Phone>
      <form className={s.form} onSubmit={submit} noValidate>
        <h1 className={s.title}>{t.join.title}</h1>
        <Field
          label={t.join.code}
          help={t.join.codeHelp}
          error={errors.code}
          className={s.codeInput}
          inputMode="numeric"
          autoComplete="off"
          value={code.length > 3 ? `${code.slice(0, 3)} ${code.slice(3)}` : code}
          onChange={(e) => setCode(normalizeCode(e.target.value))}
        />
        <Field label={t.join.name} help={t.join.nameHelp} error={errors.name} autoComplete="nickname" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />
        <fieldset className={s.avatarField}>
          <legend>{t.join.avatar}</legend>
          <div className={s.avatars}>
            {AVATARS.map((a) => (
              <button key={a} type="button" aria-pressed={a === avatar} aria-label={t.join.avatarNames[a] ?? a} onClick={() => setAvatar(a)}>{a}</button>
            ))}
          </div>
        </fieldset>
        {errors.form && <p className={s.formError} role="alert">{errors.form}</p>}
        <button className={`btn btn-primary btn-lg btn-block ${s.push}`} type="submit" aria-busy={busy}>{t.join.submit}</button>
      </form>
    </Phone>
  );
}

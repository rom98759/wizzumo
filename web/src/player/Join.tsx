import { useState, type FormEvent } from 'react';
import { t } from '../i18n/fr.ts';
import { emitAck, type KClient } from '../net/client.ts';
import { Field } from '../ui/Field.tsx';
import { deviceId, joinErrorField, normalizeCode, startingProfile, validateJoin } from './join.ts';
import { DoodlePad } from './LazyDoodlePad.tsx';
import { ProfilePicker } from './ProfilePicker.tsx';
import { Phone } from './Phone.tsx';
import s from './player.module.css';

type Errors = { code?: string | undefined; name?: string | undefined; form?: string | undefined };

export function Join({ socket, initialCode, notice, onJoined }: {
  socket: KClient;
  initialCode: string | null;
  notice: string | null;
  onJoined: (code: string, playerId: string, token: string, pending: boolean) => void;
}) {
  const [code, setCode] = useState(normalizeCode(initialCode ?? ''));
  const [name, setName] = useState(() => localStorage.getItem('kl:name') ?? '');
  const [look, setLook] = useState(() => startingProfile({ avatar: localStorage.getItem('kl:avatar'), color: localStorage.getItem('kl:color') }));
  const [drawing, setDrawing] = useState(false);
  const [errors, setErrors] = useState<Errors>(notice ? { form: notice } : {});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const local = validateJoin({ code, name });
    setErrors(local);
    if (local.code || local.name) return;
    setBusy(true);
    // getRandomValues, not randomUUID: the LAN page is plain http, where randomUUID does not exist
    const device = deviceId(localStorage, () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''));
    const r = await emitAck(socket, 'player:join', { code, name: name.trim(), avatar: look.avatar, color: look.color, device });
    setBusy(false);
    if (!r.ok) {
      const { field, message } = joinErrorField(r.error);
      return setErrors({ [field]: message });
    }
    localStorage.setItem('kl:name', name.trim());
    localStorage.setItem('kl:avatar', look.avatar);
    localStorage.setItem('kl:color', look.color);
    onJoined(code, r.playerId, r.token, r.pending === true);
  }

  if (drawing) {
    return <DoodlePad initial={look.avatar} color={look.color} onBack={() => setDrawing(false)} onDone={(avatar) => { setLook({ ...look, avatar }); setDrawing(false); }} />;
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
        <ProfilePicker avatar={look.avatar} color={look.color} name={name.trim() || undefined} onAvatar={(avatar) => setLook({ ...look, avatar })} onColor={(color) => setLook({ ...look, color })} onDraw={() => setDrawing(true)} />
        {errors.form && <p className={s.formError} role="alert">{errors.form}</p>}
        <button className={`btn btn-primary btn-lg btn-block ${s.push}`} type="submit" aria-busy={busy}>{t.join.submit}</button>
      </form>
    </Phone>
  );
}

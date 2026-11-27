import { useState, type FormEvent } from 'react';
import { t } from '../i18n/fr.ts';
import { api } from '../net/api.ts';
import { Field } from '../ui/Field.tsx';
import s from './host.module.css';

export function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api.login(password);
    setBusy(false);
    if (r.ok) return onDone();
    setError(r.status === 429 ? t.login.rate : r.status === 401 ? t.login.wrong : t.login.network);
  }
  return (
    <main className={s.center}>
      <form className={s.card} onSubmit={submit} noValidate>
        <h1 className={s.h1}>{t.login.title}</h1>
        <p className={s.muted}>{t.login.body}</p>
        <Field label={t.login.password} type="password" autoComplete="current-password" autoFocus error={error} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn btn-primary btn-lg btn-block" type="submit" aria-busy={busy}>{t.login.submit}</button>
      </form>
    </main>
  );
}

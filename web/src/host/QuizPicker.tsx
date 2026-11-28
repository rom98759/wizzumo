import { useEffect, useState } from 'react';
import { t } from '../i18n/fr.ts';
import { api, type QuizSummary } from '../net/api.ts';
import s from './host.module.css';
import type { LaunchOptions } from '../router.ts';
import { LaunchDialog } from '../ui/LaunchDialog.tsx';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; quizzes: QuizSummary[] };

export function QuizPicker({ onPick, error, screenLabel }: { onPick: (quizId: string, options: LaunchOptions, join: string | null) => Promise<void>; error: string | null; screenLabel: string | null }) {
  const [asking, setAsking] = useState<QuizSummary | null>(null);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busyId, setBusyId] = useState<string | null>(null);
  const load = () => {
    setState({ kind: 'loading' });
    void api.quizzes().then((r) => setState(r.ok ? { kind: 'ready', quizzes: r.data } : { kind: 'error' }));
  };
  useEffect(load, []);

  const pick = async (id: string, options: LaunchOptions, join: string | null) => {
    setAsking(null);
    setBusyId(id);
    await onPick(id, options, join);
    setBusyId(null);
  };

  return (
    <main className={s.page}>
      <h1 className={s.h1}>{t.picker.title}</h1>
      {screenLabel && (
        <p className={s.screenHint}>
          {t.picker.fromPhone} <strong className={`${s.screenLabel} num`}>{screenLabel}</strong>
        </p>
      )}
      {error && <p className={s.alert} role="alert">{error}</p>}
      {state.kind === 'loading' && <p className={s.muted}>{t.loading}</p>}
      {state.kind === 'error' && (
        <div className={s.stack}>
          <p className={s.alert} role="alert">{t.picker.error}</p>
          <button className="btn btn-secondary" type="button" onClick={load}>{t.picker.retry}</button>
        </div>
      )}
      {state.kind === 'ready' && state.quizzes.length === 0 && <p className={s.muted}>{t.picker.empty}</p>}
      {state.kind === 'ready' && state.quizzes.length > 0 && (
        <ul className={s.quizList}>
          {state.quizzes.map((q) => (
            <li key={q.id}>
              <span className={s.quizTitle}>{q.title}</span>
              <span className={`${s.muted} num`}>{t.picker.count(q.questionCount)}</span>
              <button className="btn btn-primary" type="button" aria-busy={busyId === q.id} disabled={busyId !== null && busyId !== q.id} onClick={() => setAsking(q)}>
                {t.picker.start}
              </button>
            </li>
          ))}
        </ul>
      )}
      {asking && <LaunchDialog quizTitle={asking.title} onLaunch={(o, join) => void pick(asking.id, o, join)} onClose={() => setAsking(null)} />}
    </main>
  );
}

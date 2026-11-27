import type { QuestionType } from '../../../shared/quiz.ts';
import type { ThemeId } from '../../../shared/themes.ts';

export type QuizSummary = { id: string; title: string; theme: ThemeId; questionCount: number; types: QuestionType[] };
export type SessionInfo = { authRequired: boolean; authenticated: boolean };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number };

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, { credentials: 'same-origin', ...init });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, data: (res.status === 204 ? undefined : await res.json()) as T };
  } catch {
    return { ok: false, status: 0 };
  }
}

export const api = {
  session: () => request<SessionInfo>('/api/session'),
  login: (password: string) =>
    request<void>('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) }),
  quizzes: () => request<QuizSummary[]>('/api/quizzes'),
};

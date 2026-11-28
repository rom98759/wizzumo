import type { QuestionType, Quiz } from '../../../shared/quiz.ts';
import type { ThemeId } from '../../../shared/themes.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';

export type QuizSummary = { id: string; title: string; theme: ThemeId; questionCount: number; types: QuestionType[] };
export type SessionInfo = { authRequired: boolean; authenticated: boolean };
export type MediaItem = { url: string; uploadedAt: number };
export type LiveGame = { code: string; quizTitle: string; phase: string; players: number; remotePath: string };
export type HistoryEntry = {
  id: string;
  quizId: string;
  quizTitle: string;
  playedAt: string;
  mode: 'solo' | 'teams';
  players: { name: string; avatar: string; score: number; rank: number; team: string | null }[];
  teams: { name: string; score: number; rank: number }[];
};
/** status 0 = network error; `issues` comes with a 400 from the quiz validator. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; issues?: ValidationIssue[] };

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, { credentials: 'same-origin', ...init });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { issues?: ValidationIssue[] } | null;
      return { ok: false, status: res.status, ...(body?.issues ? { issues: body.issues } : {}) };
    }
    return { ok: true, data: (res.status === 204 ? undefined : await res.json()) as T };
  } catch {
    return { ok: false, status: 0 };
  }
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const q = (id: string) => `/api/quizzes/${encodeURIComponent(id)}`;

export const api = {
  session: () => request<SessionInfo>('/api/session'),
  login: (password: string) => request<void>('/api/login', json('POST', { password })),
  quizzes: () => request<QuizSummary[]>('/api/quizzes'),
  quiz: (id: string) => request<Quiz>(q(id)),
  createQuiz: (quiz: unknown) => request<Quiz>('/api/quizzes', json('POST', quiz)),
  importQuiz: (quiz: unknown) => request<Quiz>('/api/quizzes/import', json('POST', quiz)),
  updateQuiz: (id: string, quiz: unknown) => request<Quiz>(q(id), json('PUT', quiz)),
  deleteQuiz: (id: string) => request<void>(q(id), { method: 'DELETE' }),
  exportUrl: (id: string) => `${q(id)}/export`,
  media: () => request<MediaItem[]>('/api/media'),
  upload: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return request<{ url: string }>('/api/media', { method: 'POST', body: form });
  },
  history: () => request<HistoryEntry[]>('/api/history'),
  rooms: () => request<LiveGame[]>('/api/rooms'),
};

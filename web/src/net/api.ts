import type { Question, QuestionType, Quiz } from '../../../shared/quiz.ts';
import type { ThemeId } from '../../../shared/themes.ts';
import type { ValidationIssue } from '../../../shared/validation.ts';
import type { ArchivedResults } from '../../../shared/protocol.ts';

export type QuizSummary = { id: string; title: string; theme: ThemeId; dark: boolean; questionCount: number; types: QuestionType[]; updatedAt: number; first: Question | null; folder: string | null };
export type SessionInfo = { authRequired: boolean; authenticated: boolean };
export type MediaItem = { url: string; type: 'image' | 'video' | 'audio'; uploadedAt: number; usedBy: string[] };
export type LiveGame = { code: string; quizTitle: string; phase: string; players: number; remotePath: string };
export type HistoryEntry = {
  id: string;
  quizId: string;
  quizTitle: string;
  playedAt: string;
  mode: 'solo' | 'teams';
  players: { name: string; avatar: string; score: number; rank: number; team: string | null }[];
  teams: { name: string; score: number; rank: number }[];
  /** the full results were kept: questions and every player's answers */
  details?: true;
};
/**
 * status 0 = network error; `issues` comes with a 400 from the quiz validator; `quiz` with a 409
 * (someone saved the quiz since this copy was loaded). `version` is the quiz's ETag.
 */
export type ApiResult<T> =
  | { ok: true; data: T; version?: string }
  | { ok: false; status: number; issues?: ValidationIssue[]; quiz?: Quiz; version?: string };

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, { credentials: 'same-origin', ...init });
    const etag = res.headers.get('etag');
    const version = etag ? { version: etag } : {};
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { issues?: ValidationIssue[]; quiz?: Quiz } | null;
      return { ok: false, status: res.status, ...version, ...(body?.issues ? { issues: body.issues } : {}), ...(body?.quiz ? { quiz: body.quiz } : {}) };
    }
    return { ok: true, data: (res.status === 204 ? undefined : await res.json()) as T, ...version };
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
  /** With `version`, the server refuses (409) if the quiz changed since that version was loaded. */
  updateQuiz: (id: string, quiz: unknown, version?: string) => {
    const init = json('PUT', quiz);
    if (version) (init.headers as Record<string, string>)['if-match'] = version;
    return request<Quiz>(q(id), init);
  },
  deleteQuiz: (id: string) => request<void>(q(id), { method: 'DELETE' }),
  setFolder: (id: string, folder: string | null) => request<void>(`${q(id)}/folder`, json('PUT', { folder })),
  exportUrl: (id: string) => `${q(id)}/export`,
  media: () => request<MediaItem[]>('/api/media'),
  upload: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return request<{ url: string; type: 'image' | 'video' | 'audio' }>('/api/media', { method: 'POST', body: form });
  },
  deleteMedia: (url: string) => request<void>(`/api/media/${encodeURIComponent(url.split('/').pop() ?? '')}`, { method: 'DELETE' }),
  history: () => request<HistoryEntry[]>('/api/history'),
  historyResults: (id: string) => request<ArchivedResults>(`/api/history/${encodeURIComponent(id)}/results`),
  rooms: () => request<LiveGame[]>('/api/rooms'),
  endRoom: (code: string) => request<void>(`/api/rooms/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  screens: () => request<{ label: string }[]>('/api/screens'),
  launchOnScreen: (label: string, body: { quizId: string; settings: unknown; joinBase?: string }) =>
    request<{ code: string; remotePath: string }>(`/api/screens/${encodeURIComponent(label)}/launch`, json('POST', body)),
  network: () => request<{ base: string | null; candidates: string[] }>('/api/network'),
};

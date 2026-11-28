export type ApiIssue = { path: string; message: string };
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: 'unreachable' | 'auth' | 'not_found' | 'invalid' | 'http'; status: number; issues: ApiIssue[] };

/** Thin client for the Kahoot Local HTTP API, logging in with the admin password when the server asks. */
export function createKahootApi({ baseUrl, password, fetch: doFetch = fetch }: {
  baseUrl: string;
  password: string | null;
  fetch?: typeof fetch;
}) {
  const base = baseUrl.replace(/\/+$/, '');
  let cookie = '';

  const send = (method: string, url: string, body?: unknown) =>
    doFetch(base + url, {
      method,
      headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  async function login(): Promise<boolean> {
    if (password === null) return false;
    const res = await send('POST', '/api/login', { password });
    if (res.status !== 204) return false;
    cookie = res.headers.get('set-cookie')?.split(';')[0] ?? '';
    return true;
  }

  async function request<T>(method: string, url: string, body?: unknown): Promise<ApiResult<T>> {
    let res: Response;
    try {
      res = await send(method, url, body);
      // the session cookie may be missing or expired: log in once, then replay
      if (res.status === 401 && (await login())) res = await send(method, url, body);
    } catch {
      return { ok: false, reason: 'unreachable', status: 0, issues: [] };
    }
    if (res.ok) return { ok: true, data: (res.status === 204 ? null : await res.json()) as T };
    const payload = (await res.json().catch(() => ({}))) as { issues?: ApiIssue[] };
    const reason = res.status === 401 ? 'auth' : res.status === 404 ? 'not_found' : res.status === 400 ? 'invalid' : 'http';
    return { ok: false, reason, status: res.status, issues: payload.issues ?? [] };
  }

  const at = (id: string) => `/api/quizzes/${encodeURIComponent(id)}`;
  return {
    baseUrl: base,
    hasPassword: password !== null,
    list: () => request<unknown[]>('GET', '/api/quizzes'),
    get: (id: string) => request<Record<string, unknown>>('GET', at(id)),
    create: (quiz: unknown) => request<{ id: string }>('POST', '/api/quizzes', quiz),
    update: (id: string, quiz: unknown) => request<{ id: string }>('PUT', at(id), quiz),
    remove: (id: string) => request<null>('DELETE', at(id)),
  };
}

export type KahootApi = ReturnType<typeof createKahootApi>;

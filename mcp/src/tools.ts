import type { ApiResult, WizzumoApi } from './api.ts';
import { QUIZ_FORMAT } from './guide.ts';

type Schema = { type: 'object'; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };
export type ToolDef = { name: string; description: string; inputSchema: Schema };
export type ToolResult = { text: string; isError: boolean };

const ID = { type: 'string', description: 'Quiz id, as returned by list_quizzes or create_quiz.' };
const QUIZ = { type: 'object', description: 'The whole quiz, in the format described by create_quiz.' };

export const TOOLS: ToolDef[] = [
  {
    name: 'list_quizzes',
    description: 'List the quizzes saved on the Wizzumo server: id, title, theme, question count and slide types.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_quiz',
    description: 'Read one quiz in full, to review it or as the base for update_quiz.',
    inputSchema: { type: 'object', properties: { id: ID }, required: ['id'], additionalProperties: false },
  },
  {
    name: 'create_quiz',
    description: `Save a new quiz on the Wizzumo server. The server validates it and, if something is wrong, returns every problem with its path (e.g. "questions.2.options.1") so you can fix and retry. On success it returns the new id and the links to play it on the TV and to edit it.\n\n${QUIZ_FORMAT}`,
    inputSchema: { type: 'object', properties: { quiz: QUIZ }, required: ['quiz'], additionalProperties: false },
  },
  {
    name: 'update_quiz',
    description: 'Replace an existing quiz with a new full version (same format as create_quiz). Read it first with get_quiz, change what is needed, send the whole quiz back. The id stays the same.',
    inputSchema: { type: 'object', properties: { id: ID, quiz: QUIZ }, required: ['id', 'quiz'], additionalProperties: false },
  },
  {
    name: 'delete_quiz',
    description: 'Delete a quiz for good. Ask the user to confirm first.',
    inputSchema: { type: 'object', properties: { id: ID }, required: ['id'], additionalProperties: false },
  },
];

const ok = (data: unknown): ToolResult => ({ text: JSON.stringify(data, null, 2), isError: false });
const fail = (text: string): ToolResult => ({ text, isError: true });

function failure(api: WizzumoApi, r: Exclude<ApiResult<unknown>, { ok: true }>, id?: string): ToolResult {
  switch (r.reason) {
    case 'unreachable':
      return fail(`The Wizzumo server at ${api.baseUrl} is not reachable. Is it running? (WIZZUMO_URL sets the address.)`);
    case 'auth':
      return fail(
        api.hasPassword
          ? 'The server rejected the admin password: check WIZZUMO_PASSWORD (it must match ADMIN_PASSWORD on the server).'
          : 'The server requires the admin password: set WIZZUMO_PASSWORD in this MCP server environment.',
      );
    case 'not_found':
      return fail(`No quiz with id "${id}". Use list_quizzes to see the ids.`);
    case 'invalid':
      return fail(`The quiz is invalid, nothing was saved. Fix these and retry:\n${r.issues.map((i) => `- ${i.path || '(quiz)'}: ${i.message}`).join('\n')}`);
    case 'http':
      return fail(`The server answered with HTTP ${r.status}.`);
  }
}

const links = (api: WizzumoApi, id: string) => ({
  id,
  playUrl: `${api.baseUrl}/host?quiz=${encodeURIComponent(id)}`,
  editUrl: `${api.baseUrl}/admin/quiz/${encodeURIComponent(id)}`,
});

export async function callTool(api: WizzumoApi, name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const def = TOOLS.find((t) => t.name === name);
  if (!def) return fail(`Unknown tool "${name}".`);
  for (const key of def.inputSchema.required ?? []) {
    const v = args[key];
    const wrong = key === 'id' ? typeof v !== 'string' || v === '' : typeof v !== 'object' || v === null || Array.isArray(v);
    if (wrong) return fail(`Missing or invalid argument "${key}".`);
  }
  const id = args.id as string;

  switch (name) {
    case 'list_quizzes': {
      const r = await api.list();
      // the first slide is only there for the list's thumbnails
      return r.ok ? ok(r.data.map((q) => (q && typeof q === 'object' ? { ...q, first: undefined } : q))) : failure(api, r);
    }
    case 'get_quiz': {
      const r = await api.get(id);
      return r.ok ? ok(r.data) : failure(api, r, id);
    }
    case 'create_quiz': {
      const r = await api.create(args.quiz);
      return r.ok ? ok(links(api, r.data.id)) : failure(api, r);
    }
    case 'update_quiz': {
      const r = await api.update(id, args.quiz);
      return r.ok ? ok(links(api, r.data.id)) : failure(api, r, id);
    }
    default: {
      const r = await api.remove(id);
      return r.ok ? ok({ deleted: id }) : failure(api, r, id);
    }
  }
}

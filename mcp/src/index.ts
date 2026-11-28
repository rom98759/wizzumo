import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { createKahootApi } from './api.ts';
import { readConfig } from './config.ts';
import { TOOLS, callTool } from './tools.ts';

const api = createKahootApi(readConfig(process.env));

const server = new Server(
  { name: 'kahoot-local', version: '1.0.0' },
  {
    capabilities: { tools: {} },
    instructions:
      'Tools to create, read, update and delete quizzes on a Kahoot Local server (party quiz game: TV + phones). ' +
      'Write the quiz, call create_quiz, fix any reported problem and retry, then give the user the playUrl.',
  },
);

server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: TOOLS }));
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const r = await callTool(api, req.params.name, req.params.arguments ?? {});
  return { content: [{ type: 'text', text: r.text }], isError: r.isError };
});

await server.connect(new StdioServerTransport());

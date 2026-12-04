import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createDatabase } from './db/index.js';
import { notifyLocalServer } from './events.js';
import { createStudioMcpServer } from './mcp/server.js';
import { seedIfEmpty } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DATABASE_PATH ?? path.resolve(__dirname, '../data/studio.db');

async function main() {
  const { db } = createDatabase(DB_PATH);
  await seedIfEmpty(db);

  const server = createStudioMcpServer(db, {
    onChange: async (resource, id) => {
      await notifyLocalServer(resource, id);
    },
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[resume-studio-mcp] stdio server ready (db: ${DB_PATH})`);
}

main().catch((err) => {
  console.error('[resume-studio-mcp] fatal error:', err);
  process.exit(1);
});

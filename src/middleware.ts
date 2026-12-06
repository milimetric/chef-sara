import type { StartMiddleware } from '@solidjs/vite-plugin';
import { Hono } from 'hono';
import { sql } from './server/db';

type Env = { Bindings: { next: () => Promise<Response> } };

const api = new Hono<Env>();

api.get('/stored-images/instance/:id', async (c) => {
  const [row] = await sql<{ picture: Buffer | null }[]>`
    SELECT picture FROM recipe_instance WHERE id = ${Number(c.req.param('id'))}
  `;
  if (!row?.picture) return c.text('Not found', 404);
  const png = row.picture[0] === 0x89;
  return c.body(new Uint8Array(row.picture), 200, {
    'Content-Type': png ? 'image/png' : 'image/jpeg',
    'Cache-Control': 'public, max-age=2592000',
  });
});

// Anything Hono doesn't route goes on to Solid (pages, server functions).
api.notFound((c) => c.env.next());

// This site is private: tell every crawler, on every response (pages, images,
// robots.txt too), not to index or follow anything.
export default (async (event, next) => {
  const response = await api.fetch(event.request, { next });
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, noimageindex');
  return response;
}) satisfies StartMiddleware;

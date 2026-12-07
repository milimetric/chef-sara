import type { StartMiddleware } from '@solidjs/vite-plugin';
import { configureServerErrors } from '@solidjs/web';
import { Hono } from 'hono';
import { sql } from './server/db';
import { sessionUser } from './server/auth';
import { auth } from './server/auth-routes';

// Production builds show visitors only "Internal Server Error"; log the real
// error (with what failed: render, server function or request) to the journal.
configureServerErrors({
    onError: (error, context) => console.error(`[${context.kind}]`, error),
});

type Env = { Bindings: { next: () => Promise<Response> } };

const api = new Hono<Env>();

api.get('/stored-images/instance/:id', async (c) => {
    const id = Number(c.req.param('id'));
    if (!Number.isSafeInteger(id)) return c.text('Not found', 404);
    const [row] = await sql<{ picture: Buffer | null }[]>`
        SELECT picture FROM recipe_instance WHERE id = ${id}
    `;
    if (!row?.picture) return c.text('Not found', 404);
    const png = row.picture[0] === 0x89;
    return c.body(new Uint8Array(row.picture), 200, {
        'Content-Type': png ? 'image/png' : 'image/jpeg',
        'Cache-Control': 'public, max-age=2592000',
    });
});

api.route('/auth', auth);

// Anything Hono doesn't route goes on to Solid (pages, server functions).
api.notFound((c) => c.env.next());

const sessionToken = (request: Request) =>
    /(?:^|;\s*)session=([^;]+)/.exec(request.headers.get('cookie') ?? '')?.[1];

export default (async (event, next) => {
    // who's signed in, for pages and server functions (see currentUser())
    (event.locals as { user?: string | null }).user = await sessionUser(sessionToken(event.request));

    const response = await api.fetch(event.request, { next });
    // This site is private: tell every crawler, on every response, not to
    // index or follow anything.
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, noimageindex');
    return response;
}) satisfies StartMiddleware;

import 'server-only';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { SESSION_COOKIE, SESSION_DAYS, createSession, deleteSession, isInvited } from './auth';
import { authorizationUrl, newLoginRequest, verifiedEmail } from './google';

// /auth/login → Google → /auth/callback → session cookie → back where you were.
export const auth = new Hono();

const shortLived = { httpOnly: true, secure: true, sameSite: 'Lax', path: '/auth', maxAge: 600 } as const;

// only same-site paths, so the login can't be used to bounce people elsewhere.
// Parsed the way a browser would, since "/\evil.com" and "/<tab>/evil.com"
// both lead off-site.
const safeNext = (next: string | undefined) => {
    if (!next) return '/';
    try {
        const url = new URL(next, 'https://same.site');
        return url.origin === 'https://same.site' ? url.pathname + url.search + url.hash : '/';
    } catch {
        return '/';
    }
};

auth.get('/login', (c) => {
    const { state, verifier } = newLoginRequest();
    setCookie(c, 'google_state', state, shortLived);
    setCookie(c, 'google_verifier', verifier, shortLived);
    setCookie(c, 'login_next', safeNext(c.req.query('next')), shortLived);
    return c.redirect(authorizationUrl(state, verifier));
});

auth.get('/callback', async (c) => {
    const state = getCookie(c, 'google_state');
    const verifier = getCookie(c, 'google_verifier');
    const next = safeNext(getCookie(c, 'login_next'));
    for (const name of ['google_state', 'google_verifier', 'login_next']) deleteCookie(c, name, { path: '/auth' });

    const code = c.req.query('code');
    if (!code || !state || !verifier || c.req.query('state') !== state) {
        return c.text('Sign-in expired or was interrupted. Please try again.', 400);
    }
    const email = await verifiedEmail(code, verifier);
    if (!email) return c.text('Google did not confirm an email address for that account.', 400);

    if (!(await isInvited(email))) {
        return c.html(
            `<!doctype html><meta name="viewport" content="width=device-width">
             <title>Not invited</title>
             <p>${escape(email)} hasn't been invited yet. Ask someone who can sign in to invite you.</p>
             <p><a href="/">Back to the recipes</a></p>`,
            403,
        );
    }

    const token = await createSession(email);
    setCookie(c, SESSION_COOKIE, token, {
        httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAge: SESSION_DAYS * 86400,
    });
    return c.redirect(next);
});

auth.post('/logout', async (c) => {
    await deleteSession(getCookie(c, SESSION_COOKIE));
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.redirect('/', 303);
});

const escape = (s: string) =>
    s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

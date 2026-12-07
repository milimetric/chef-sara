import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { getRequestEvent } from '@solidjs/web';
import { sql } from './db';

export const SESSION_COOKIE = 'session';
export const SESSION_DAYS = 30;

// Only the hash is stored, so a copy of the session table can't sign anyone in.
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function isInvited(email: string) {
    const [row] = await sql`SELECT 1 FROM app_user WHERE email = ${email}`;
    return Boolean(row);
}

// Returns the token for the cookie.
export async function createSession(email: string) {
    const token = randomBytes(32).toString('base64url');
    await sql`
        INSERT INTO session (id, email, expires_at)
        VALUES (${hash(token)}, ${email}, now() + make_interval(days => ${SESSION_DAYS}))
    `;
    await sql`UPDATE app_user SET last_login_at = now() WHERE email = ${email}`;
    return token;
}

export async function sessionUser(token: string | undefined) {
    if (!token) return null;
    const [row] = await sql<{ email: string }[]>`
        SELECT email FROM session WHERE id = ${hash(token)} AND expires_at > now()
    `;
    return row?.email ?? null;
}

export async function deleteSession(token: string | undefined) {
    if (token) await sql`DELETE FROM session WHERE id = ${hash(token)}`;
}

// The signed-in user's email, set on the request by src/middleware.ts.
export function currentUser(): string | null {
    return (getRequestEvent()?.locals as { user?: string | null } | undefined)?.user ?? null;
}

export function requireUser(): string {
    const user = currentUser();
    if (!user) throw new Error('Sign in first');
    return user;
}

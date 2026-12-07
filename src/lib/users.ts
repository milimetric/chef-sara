import { formAction, query } from '@solidjs/router';
import { currentUser, requireUser } from '../server/auth';
import { sql } from '../server/db';

export type AppUser = {
    email: string;
    invited_by: string | null;
    invited_at: Date;
    last_login_at: Date | null;
};

export const getCurrentUser = query(async () => {
    'use server';
    return currentUser();
}, 'current-user');

export const getUsers = query(async () => {
    'use server';
    requireUser();
    const rows = await sql<AppUser[]>`
        SELECT email, invited_by, invited_at, last_login_at FROM app_user ORDER BY invited_at, email
    `;
    return [...rows];
}, 'users');

// Anyone signed in can invite anyone: inviting just lets that Google account sign in.
export const inviteUser = formAction(async (form: FormData) => {
    'use server';
    const me = requireUser();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { error: `“${email}” doesn't look like an email address.` };
    }
    const added = await sql`
        INSERT INTO app_user (email, invited_by) VALUES (${email}, ${me})
        ON CONFLICT DO NOTHING RETURNING email
    `;
    return added.length ? { invited: email } : { error: `${email} can already sign in.` };
});

import { useSubmissions, type RouteDefinition } from '@solidjs/router';
import { For, Show, createMemo } from 'solid-js';
import { getCurrentUser, getUsers, inviteUser } from '../lib/users';

export const route = {
    preload: () => void getCurrentUser(),
} satisfies RouteDefinition;

const day = (d: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : '—');

export default function Invite() {
    const me = createMemo(() => getCurrentUser());

    return (
        <Show
            when={me()}
            fallback={
                <article>
                    <p>Only people who can sign in can invite others.</p>
                    <a href="/auth/login?next=/invite" target="_self" role="button">Sign in with Google</a>
                </article>
            }
        >
            <InviteForm />
        </Show>
    );
}

function InviteForm() {
    const users = createMemo(() => getUsers());
    const submissions = useSubmissions(inviteUser);
    inviteUser.onSubmit(() => submissions.forEach((s) => s.clear()));
    const result = () => submissions.at(-1)?.result;

    return (
        <article>
            <header><h2>Invite someone</h2></header>
            <form action={inviteUser} method="post">
                <fieldset role="group">
                    <input type="email" name="email" placeholder="their.google.address@gmail.com" aria-label="Email" required />
                    <button type="submit">Invite</button>
                </fieldset>
            </form>
            <Show when={result()}>
                {(r) => (
                    <Show when={r().invited} fallback={<p class="notice error">{r().error}</p>}>
                        <p class="notice">
                            Invited <strong>{r().invited}</strong>. Let them know they can sign in with that
                            Google account on this site.
                        </p>
                    </Show>
                )}
            </Show>

            <h3>Who can sign in</h3>
            <table>
                <thead><tr><th>Email</th><th>Invited by</th><th>Invited</th><th>Last sign-in</th></tr></thead>
                <tbody>
                    <For each={users()}>
                        {(u) => (
                            <tr>
                                <td>{u.email}</td>
                                <td>{u.invited_by ?? '—'}</td>
                                <td>{day(u.invited_at)}</td>
                                <td>{day(u.last_login_at)}</td>
                            </tr>
                        )}
                    </For>
                </tbody>
            </table>
        </article>
    );
}

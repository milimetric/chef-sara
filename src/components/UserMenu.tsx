import { useLocation } from '@solidjs/router';
import { Show, createMemo } from 'solid-js';
import { getCurrentUser } from '../lib/users';

// target="_self" sends these to the server's /auth routes instead of the router.
export default function UserMenu() {
    const me = createMemo(() => getCurrentUser());
    const location = useLocation();
    const here = () => encodeURIComponent(location.pathname + location.search);

    return (
        <nav class="user-menu" aria-label="Account">
            <Show
                when={me()}
                fallback={<a href={`/auth/login?next=${here()}`} target="_self">Sign in</a>}
            >
                {(email) => (
                    <>
                        <span class="who">{email()}</span>
                        <a href="/recipe/new">New recipe</a>
                        <a href="/invite">Invite</a>
                        <form action="/auth/logout" method="post" target="_self">
                            <button type="submit" class="link">Sign out</button>
                        </form>
                    </>
                )}
            </Show>
        </nav>
    );
}

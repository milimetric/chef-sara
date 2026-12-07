import { useLocation, useSearchParams } from '@solidjs/router';
import { Show, createMemo } from 'solid-js';
import { getCurrentUser } from '../lib/users';

// "Mine | All" for recipe lists, kept in the URL as ?mine=1 so it works
// without JavaScript and survives a reload. Only shown when signed in.
export default function MineFilter() {
    const me = createMemo(() => getCurrentUser());
    const location = useLocation();
    const [params] = useSearchParams();
    const mine = () => params.mine !== undefined;
    const href = (on: boolean) => {
        const search = new URLSearchParams(location.search);
        if (on) search.set('mine', '1');
        else search.delete('mine');
        const qs = search.toString();
        return location.pathname + (qs ? `?${qs}` : '');
    };

    return (
        <Show when={me()}>
            <div role="group" class="mine-filter" aria-label="Whose recipes">
                <a role="button" href={href(false)} class={mine() ? 'outline' : undefined} aria-current={mine() ? undefined : 'true'}>All</a>
                <a role="button" href={href(true)} class={mine() ? undefined : 'outline'} aria-current={mine() ? 'true' : undefined}>Mine</a>
            </div>
        </Show>
    );
}

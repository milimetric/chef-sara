import { useSearchParams, type RouteDefinition, type RouteProps } from '@solidjs/router';
import { For, Show, createMemo } from 'solid-js';
import CookingLog from '../components/CookingLog';
import { getCookings } from '../lib/cookings';
import { getRecipe, viewRecipe } from '../lib/recipes';
import { getCurrentUser } from '../lib/users';

// Right after saving (?saved) or logging a cooking (?cooked) the page loads
// without counting a view.
const load = (id: number, back: boolean) => (back ? getRecipe(id) : viewRecipe(id));
const isBack = (search: URLSearchParams) => search.has('saved') || search.has('cooked');

export const route = {
    preload: ({ params, location }) => {
        void getCurrentUser();
        void load(Number(params.id), isBack(new URLSearchParams(location.search)));
        void getCookings(Number(params.id));
    },
} satisfies RouteDefinition;

export default function Recipe(props: RouteProps<'/recipe/details/:id'>) {
    const [search] = useSearchParams();
    const saved = () => search.saved !== undefined;
    const cooked = () => search.cooked !== undefined;
    const recipe = createMemo(() => load(Number(props.params.id), saved() || cooked()));
    const me = createMemo(() => getCurrentUser());

    return (
        <Show when={recipe()} fallback={<p>No such recipe.</p>}>
            {(r) => (
                <>
                <Show when={saved()}><p class="notice">Saved.</p></Show>
                <Show when={cooked()}><p class="notice">Logged.</p></Show>
                <article>
                    <header>
                        <Show when={me()}>
                            <a href={`/recipe/edit/${r().id}`} class="edit-link">Edit</a>
                        </Show>
                        <h2>{r().title}</h2>
                        <small>serves {r().serves_min === r().serves_max ? r().serves_min : `${r().serves_min}-${r().serves_max}`} · {r().view_count} views</small>
                    </header>
                    <ul class="ingredients">
                        <For each={r().ingredients}>
                            {(i) => (
                                <Show when={i.amount !== null} fallback={<li class="heading">{i.ingredient.replace(/[[\]]/g, '')}</li>}>
                                    <li>
                                        <span class="amount">{i.amount}</span>
                                        <span class="unit">{i.amount_type}</span>
                                        <span>{i.ingredient}</span>
                                    </li>
                                </Show>
                            )}
                        </For>
                    </ul>
                    {/* steps were stored with <br/> for newlines; render as text, never HTML */}
                    <p class="steps">{r().steps.replaceAll('<br/>', '\n')}</p>
                    <Show when={r().references.length}>
                        <h4>Links</h4>
                        <ul>
                            <For each={r().references}>{(l) => <li><a href={l.link}>{l.name}</a></li>}</For>
                        </ul>
                    </Show>
                    <CookingLog recipeId={r().id} signedIn={!!me()} />
                </article>
                </>
            )}
        </Show>
    );
}

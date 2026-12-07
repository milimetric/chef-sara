import { type RouteDefinition, type RouteProps } from '@solidjs/router';
import { Show, createMemo } from 'solid-js';
import RecipeForm from '../components/RecipeForm';
import SignInFirst from '../components/SignInFirst';
import { getRecipe } from '../lib/recipes';
import { getCurrentUser } from '../lib/users';

export const route = {
    preload: ({ params }) => {
        void getCurrentUser();
        void getRecipe(Number(params.id));
    },
} satisfies RouteDefinition;

export default function EditRecipe(props: RouteProps<'/recipe/edit/:id'>) {
    const id = () => Number(props.params.id);
    const me = createMemo(() => getCurrentUser());
    const recipe = createMemo(() => getRecipe(id()));

    return (
        <Show when={me()} fallback={<SignInFirst what="edit recipes" next={`/recipe/edit/${id()}`} />}>
            <Show when={recipe()} fallback={<p>No such recipe.</p>}>
                {(r) => (
                    <article>
                        <header><h2>Edit {r().title}</h2></header>
                        <RecipeForm recipe={r()} />
                    </article>
                )}
            </Show>
        </Show>
    );
}

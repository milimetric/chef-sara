import { type RouteDefinition } from '@solidjs/router';
import { Show, createMemo } from 'solid-js';
import RecipeForm from '../components/RecipeForm';
import SignInFirst from '../components/SignInFirst';
import { getCurrentUser } from '../lib/users';

export const route = {
    preload: () => void getCurrentUser(),
} satisfies RouteDefinition;

export default function NewRecipe() {
    const me = createMemo(() => getCurrentUser());

    return (
        <Show when={me()} fallback={<SignInFirst what="add recipes" next="/recipe/new" />}>
            <article>
                <header><h2>New recipe</h2></header>
                <RecipeForm />
            </article>
        </Show>
    );
}

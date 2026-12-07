import { useSearchParams, type RouteDefinition } from '@solidjs/router';
import { For, createMemo } from 'solid-js';
import MineFilter from '../components/MineFilter';
import RecipeCard from '../components/RecipeCard';
import { getRecipes } from '../lib/recipes';
import { getCurrentUser } from '../lib/users';

export const route = {
    preload: ({ location }) => {
        void getCurrentUser();
        void getRecipes(new URLSearchParams(location.search).has('mine'));
    },
} satisfies RouteDefinition;

export default function Home() {
    const [params] = useSearchParams();
    const recipes = createMemo(() => getRecipes(params.mine !== undefined));

    return (
        <>
            <MineFilter />
            <div class="recipe-grid">
                <For each={recipes()}>{(r) => <RecipeCard recipe={r} />}</For>
            </div>
        </>
    );
}

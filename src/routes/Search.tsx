import { useSearchParams } from '@solidjs/router';
import { For, Show, createMemo } from 'solid-js';
import MineFilter from '../components/MineFilter';
import RecipeCard from '../components/RecipeCard';
import { searchRecipes } from '../lib/recipes';

// The full results page: where the search box submits, and what works
// without JavaScript.
export default function Search() {
    const [params] = useSearchParams();
    const text = () => String(params.q ?? '');
    const results = createMemo(() => searchRecipes(text(), params.mine !== undefined));

    return (
        <>
            <h2 class="page-title">
                {results().length} {results().length === 1 ? 'recipe' : 'recipes'} with “{text()}”
            </h2>
            <MineFilter />
            <Show when={results().length} fallback={<p>Nothing matched. Try a single ingredient, like “garlic”.</p>}>
                <div class="recipe-grid">
                    <For each={results()}>{(r) => <RecipeCard recipe={r} />}</For>
                </div>
            </Show>
        </>
    );
}

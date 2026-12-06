import type { RouteDefinition } from '@solidjs/router';
import { For, createMemo } from 'solid-js';
import RecipeCard from '../components/RecipeCard';
import { getRecipes } from '../lib/recipes';

export const route = {
  preload: () => void getRecipes(),
} satisfies RouteDefinition;

export default function Home() {
  const recipes = createMemo(() => getRecipes());

  return (
    <div class="recipe-grid">
      <For each={recipes()}>{(r) => <RecipeCard recipe={r} />}</For>
    </div>
  );
}

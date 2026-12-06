import { query } from '@solidjs/router';
import { sql } from '../server/db';

export type RecipeSummary = {
  id: number;
  title: string;
  view_count: number;
  picture_id: number | null;
};

export type SearchEntry = {
  id: number;
  title: string;
  picture_id: number | null;
  ingredients: string; // units + ingredients, lowercased and joined, for matching
};

export type Recipe = {
  id: number;
  title: string;
  serves_min: number;
  serves_max: number;
  steps: string;
  view_count: number;
  ingredients: { amount: string | null; amount_type: string | null; ingredient: string }[];
  references: { name: string; link: string }[];
};

// The recipe's most recent photo (expects the recipe aliased as r).
const latestPicture = () => sql`
  (SELECT i.id FROM recipe_instance i
    WHERE i.recipe_id = r.id AND i.picture_exists
    ORDER BY i.created DESC LIMIT 1)
`;

// Every recipe, most viewed first.
export const getRecipes = query(async () => {
  'use server';
  const rows = await sql<RecipeSummary[]>`
    SELECT r.id, r.title, r.view_count, ${latestPicture()} AS picture_id
      FROM recipe r
     ORDER BY r.view_count DESC, r.title
  `;
  return [...rows];
}, 'recipes');

// Recipes with a word in the title or any ingredient that starts with the
// text (so "gar" finds garlic, not sugar); title matches first.
export const searchRecipes = query(async (text: string) => {
  'use server';
  const t = text.trim();
  if (!t) return [];
  const pattern = `\\m${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`;
  const rows = await sql<RecipeSummary[]>`
    SELECT r.id, r.title, r.view_count, ${latestPicture()} AS picture_id
      FROM recipe r
     WHERE r.title ~* ${pattern}
        OR EXISTS (SELECT 1 FROM recipe_ingredient i
                    WHERE i.recipe_id = r.id
                      AND concat_ws(' ', i.amount_type, i.ingredient) ~* ${pattern})
     ORDER BY r.title ~* ${pattern} DESC, r.view_count DESC, r.title
  `;
  return [...rows];
}, 'search');

// Everything the search box needs to suggest matches as you type. Loaded the
// first time the box gets focus, so pages don't carry it.
export const getSearchIndex = query(async () => {
  'use server';
  const rows = await sql<SearchEntry[]>`
    SELECT r.id, r.title, ${latestPicture()} AS picture_id,
           lower(coalesce(string_agg(concat_ws(' ', i.amount_type, i.ingredient), ' '), '')) AS ingredients
      FROM recipe r
      LEFT JOIN recipe_ingredient i ON i.recipe_id = r.id
     GROUP BY r.id
     ORDER BY r.view_count DESC, r.title
  `;
  return [...rows];
}, 'search-index');

// Loading a recipe counts as a view: the server render on a page load, or
// the fetch on a client-side navigation.
export const viewRecipe = query(async (id: number) => {
  'use server';
  const [recipe] = await sql<Omit<Recipe, 'ingredients' | 'references'>[]>`
    UPDATE recipe SET view_count = view_count + 1
     WHERE id = ${id}
    RETURNING id, title, serves_min, serves_max, steps, view_count
  `;
  if (!recipe) return null;
  const ingredients = await sql<Recipe['ingredients']>`
    SELECT amount, amount_type, ingredient FROM recipe_ingredient
     WHERE recipe_id = ${id} ORDER BY sort_order
  `;
  const references = await sql<Recipe['references']>`
    SELECT name, link FROM recipe_reference WHERE recipe_id = ${id} ORDER BY id
  `;
  return { ...recipe, ingredients: [...ingredients], references: [...references] } satisfies Recipe;
}, 'recipe');

export const pictureUrl = (id: number | null) =>
  id ? `/stored-images/instance/${id}` : '/placeholder.svg';

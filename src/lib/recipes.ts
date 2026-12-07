import { formAction, query } from '@solidjs/router';
import { redirect, respond } from '@solidjs/web';
import { currentUser, requireUser } from '../server/auth';
import { sql } from '../server/db';
import { parseIngredient, parseLink } from './ingredients';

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

// With mine, only recipes by whoever is signed in (ignored when signed out).
const byChef = (mine: boolean) => {
    const me = mine ? currentUser() : null;
    return me ? sql`lower(r.chef_email) = ${me}` : sql`true`;
};

// Every recipe, most viewed first.
export const getRecipes = query(async (mine: boolean = false) => {
    'use server';
    const rows = await sql<RecipeSummary[]>`
        SELECT r.id, r.title, r.view_count, ${latestPicture()} AS picture_id
          FROM recipe r
         WHERE ${byChef(mine)}
         ORDER BY r.view_count DESC, r.title
    `;
    return [...rows];
}, 'recipes');

// Recipes with a word in the title or any ingredient that starts with the
// text (so "gar" finds garlic, not sugar); title matches first.
export const searchRecipes = query(async (text: string, mine: boolean = false) => {
    'use server';
    const t = text.trim();
    if (!t) return [];
    const pattern = `\\m${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`;
    const rows = await sql<RecipeSummary[]>`
        SELECT r.id, r.title, r.view_count, ${latestPicture()} AS picture_id
          FROM recipe r
         WHERE (r.title ~* ${pattern}
                OR EXISTS (SELECT 1 FROM recipe_ingredient i
                            WHERE i.recipe_id = r.id
                              AND concat_ws(' ', i.amount_type, i.ingredient) ~* ${pattern}))
           AND ${byChef(mine)}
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

async function loadRecipe(id: number, countView: boolean) {
    if (!Number.isSafeInteger(id)) return null; // /recipe/details/abc
    const [recipe] = countView
        ? await sql<Omit<Recipe, 'ingredients' | 'references'>[]>`
                UPDATE recipe SET view_count = view_count + 1
                 WHERE id = ${id}
                RETURNING id, title, serves_min, serves_max, steps, view_count`
        : await sql<Omit<Recipe, 'ingredients' | 'references'>[]>`
                SELECT id, title, serves_min, serves_max, steps, view_count
                  FROM recipe WHERE id = ${id}`;
    if (!recipe) return null;
    const ingredients = await sql<Recipe['ingredients']>`
        SELECT amount, amount_type, ingredient FROM recipe_ingredient
         WHERE recipe_id = ${id} ORDER BY sort_order
    `;
    const references = await sql<Recipe['references']>`
        SELECT name, link FROM recipe_reference WHERE recipe_id = ${id} ORDER BY id
    `;
    return { ...recipe, ingredients: [...ingredients], references: [...references] } satisfies Recipe;
}

// Loading a recipe page counts as a view: the server render on a page load,
// or the fetch on a client-side navigation.
export const viewRecipe = query(async (id: number) => {
    'use server';
    return loadRecipe(id, true);
}, 'view-recipe'); // not prefixed 'recipe', so revalidating 'recipe' skips it

// The same, without counting (the edit page, and right after saving).
export const getRecipe = query(async (id: number) => {
    'use server';
    return loadRecipe(id, false);
}, 'recipe');

// Anyone signed in can edit any recipe.
// A form error: shown on the form, refetching nothing (by default the router
// refetches every query after an action, which would count a view).
export const formError = (error: string) => respond({ error }, { revalidate: [] });

// id null creates a new recipe, chef'd by whoever is signed in.
export const saveRecipe = formAction(async (id: number | null, form: FormData) => {
    'use server';
    const chef = requireUser();
    const field = (name: string) => String(form.get(name) ?? '');
    const lines = (name: string) => field(name).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    const title = field('title').trim();
    const servesMin = Number.parseInt(field('serves_min'), 10);
    const servesMax = Number.parseInt(field('serves_max'), 10);
    if (!title) return formError('The recipe needs a title.');
    if (!(servesMin >= 1 && servesMax >= servesMin)) {
        return formError('Serves should be a number, with the second at least as big as the first.');
    }
    const links = lines('links').map((l) => [l, parseLink(l)] as const);
    const badLink = links.find(([, parsed]) => !parsed);
    if (badLink) return formError(`“${badLink[0]}” doesn't look like a web link.`);
    const steps = field('steps').trim().replace(/\r?\n/g, '<br/>');

    const saved = await sql.begin(async (tx) => {
        const [row] = id === null
            ? await tx`
                    INSERT INTO recipe (chef_email, title, serves_min, serves_max, steps)
                    VALUES (${chef}, ${title}, ${servesMin}, ${servesMax}, ${steps}) RETURNING id
                `
            : await tx`
                    UPDATE recipe SET title = ${title}, serves_min = ${servesMin}, serves_max = ${servesMax},
                                      steps = ${steps}
                     WHERE id = ${id} RETURNING id
                `;
        if (!row) throw new Error(`No recipe ${id}`);
        const recipeId = row.id as number;
        await tx`DELETE FROM recipe_ingredient WHERE recipe_id = ${recipeId}`;
        const ingredients = lines('ingredients').map((l, i) => ({ recipe_id: recipeId, sort_order: i + 1, ...parseIngredient(l) }));
        if (ingredients.length) await tx`INSERT INTO recipe_ingredient ${tx(ingredients)}`;
        await tx`DELETE FROM recipe_reference WHERE recipe_id = ${recipeId}`;
        const references = links.map(([, parsed]) => ({ recipe_id: recipeId, ...parsed! }));
        if (references.length) await tx`INSERT INTO recipe_reference ${tx(references)}`;
        return recipeId;
    });
    // ?saved shows a note and loads without counting a view; revalidate only
    // the non-counting queries (the default refetches everything, view included)
    throw redirect(`/recipe/details/${saved}?saved`, {
        revalidate: ['recipe', 'recipes', 'search', 'search-index'],
    });
});

export const pictureUrl = (id: number | null) =>
    id ? `/stored-images/instance/${id}` : '/placeholder.svg';

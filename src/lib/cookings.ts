import { formAction, query } from '@solidjs/router';
import { redirect } from '@solidjs/web';
import { requireUser } from '../server/auth';
import { sql } from '../server/db';
import { formError } from './recipes';

// One time someone cooked a recipe: what they thought, and maybe a photo.
export type Cooking = {
    id: number;
    created: Date;
    comments: string | null;
    picture_exists: boolean;
};

const MAX_PHOTO_BYTES = 8 * 1024 * 1024; // the browser shrinks photos first; this is for no-JS posts

// Newest first.
export const getCookings = query(async (recipeId: number) => {
    'use server';
    if (!Number.isSafeInteger(recipeId)) return [];
    const rows = await sql<Cooking[]>`
        SELECT id, created, comments, picture_exists FROM recipe_instance
         WHERE recipe_id = ${recipeId} ORDER BY created DESC
    `;
    return [...rows];
}, 'cookings');

const isJpeg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

// Anyone signed in can log a cooking of any recipe.
export const logCooking = formAction(async (recipeId: number, form: FormData) => {
    'use server';
    requireUser();
    const comments = String(form.get('comments') ?? '').replace(/\r\n/g, '\n').trim();
    const photo = form.get('photo');
    let picture: Buffer | null = null;
    if (photo instanceof Blob && photo.size > 0) {
        if (photo.size > MAX_PHOTO_BYTES) return formError('That photo is too big (8 MB at most).');
        const bytes = new Uint8Array(await photo.arrayBuffer());
        if (!isJpeg(bytes) && !isPng(bytes)) return formError('The photo should be a JPEG or PNG.');
        picture = Buffer.from(bytes);
    }
    if (!comments && !picture) return formError('Say how it went, or add a photo.');

    const [row] = await sql`
        INSERT INTO recipe_instance (recipe_id, comments, picture, picture_exists)
        SELECT id, ${comments || null}, ${picture}, ${picture !== null} FROM recipe WHERE id = ${recipeId}
        RETURNING id
    `;
    if (!row) throw new Error(`No recipe ${recipeId}`);
    // ?cooked shows a note and loads without counting a view (see saveRecipe)
    throw redirect(`/recipe/details/${recipeId}?cooked#cooked`, {
        revalidate: ['recipe', 'recipes', 'search', 'search-index', 'cookings'],
    });
});

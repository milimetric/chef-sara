import { useSubmissions } from '@solidjs/router';
import { Show } from 'solid-js';
import { formatIngredient } from '../lib/ingredients';
import { saveRecipe, type Recipe } from '../lib/recipes';

// Edits the given recipe, or creates one when there is none.
export default function RecipeForm(props: { recipe?: Recipe }) {
    const submissions = useSubmissions(saveRecipe);
    saveRecipe.onSubmit(() => submissions.forEach((s) => s.clear()));
    const error = () => submissions.at(-1)?.result?.error ?? submissions.at(-1)?.error?.message;
    const r = () => props.recipe;

    return (
        <form action={saveRecipe.with(r()?.id ?? null)} method="post" class="edit-recipe">
            <label>
                Title
                <input name="title" value={r()?.title ?? ''} required />
            </label>
            <fieldset class="serves">
                <legend>Serves</legend>
                <input name="serves_min" type="number" min="1" value={r()?.serves_min ?? 4} aria-label="Serves at least" required />
                <span>to</span>
                <input name="serves_max" type="number" min="1" value={r()?.serves_max ?? 4} aria-label="Serves at most" required />
            </fieldset>
            <label>
                Ingredients
                <textarea name="ingredients" rows="14" spellcheck>
                    {r()?.ingredients.map(formatIngredient).join('\n') ?? ''}
                </textarea>
                <small>One per line: amount, unit, then the ingredient. Put a line in [brackets] for a section heading.</small>
            </label>
            <label>
                Steps
                <textarea name="steps" rows="14" spellcheck>{r()?.steps.replaceAll('<br/>', '\n') ?? ''}</textarea>
            </label>
            <label>
                Links
                <textarea name="links" rows="3">{r()?.references.map((l) => l.link).join('\n') ?? ''}</textarea>
                <small>One per line.</small>
            </label>
            <Show when={error()}>{(e) => <p class="notice error">{e()}</p>}</Show>
            <div class="actions">
                <button type="submit">Save</button>
                <a href={r() ? `/recipe/details/${r()!.id}` : '/'}>Cancel</a>
            </div>
        </form>
    );
}

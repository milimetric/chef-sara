import { useSubmissions } from '@solidjs/router';
import { For, Show, createMemo } from 'solid-js';
import { getCookings, logCooking } from '../lib/cookings';
import { pictureUrl } from '../lib/recipes';

const MAX_SIDE = 1200;

const day = (d: Date) =>
    new Date(d).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

// Shrink a picked photo in the browser to a JPEG at most MAX_SIDE px on a
// side, and put it back in the input, so big phone photos upload quickly. If
// the browser can't read the image, the original is left for the server to judge.
async function shrink(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
        if (!blob) return;
        const files = new DataTransfer();
        files.items.add(new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }));
        input.files = files.files;
    } catch {
        // keep the original
    }
}

export default function CookingLog(props: { recipeId: number; signedIn: boolean }) {
    const cookings = createMemo(() => getCookings(props.recipeId));
    const submissions = useSubmissions(logCooking);
    let form: HTMLFormElement | undefined;
    logCooking.onSubmit(() => submissions.forEach((s) => s.clear()));
    // after a soft navigation the form is still here, holding what was logged
    logCooking.onSettled((s) => { if (!s.error && !s.result?.error) form?.reset(); });
    const error = () => submissions.at(-1)?.result?.error ?? submissions.at(-1)?.error?.message;

    return (
        <section class="cookings" id="cooked">
            <Show when={cookings()?.length}>
                <h3>Cooked</h3>
                <For each={cookings()}>
                    {(c) => (
                        <article class="cooking">
                            <p><strong>{day(c.created)}</strong><Show when={c.comments}>: {c.comments}</Show></p>
                            <Show when={c.picture_exists}>
                                <img src={pictureUrl(c.id)} alt={`How it turned out on ${day(c.created)}`} loading="lazy" />
                            </Show>
                        </article>
                    )}
                </For>
            </Show>
            <Show when={props.signedIn}>
                <h3>Cook it some more!</h3>
                <form ref={form} action={logCooking.with(props.recipeId)} method="post" enctype="multipart/form-data" class="cook-it">
                    <label>
                        How did it go?
                        <textarea name="comments" rows="4" spellcheck />
                    </label>
                    <label>
                        Photo
                        <input name="photo" type="file" accept="image/jpeg,image/png,image/*" onChange={(e) => shrink(e.currentTarget)} />
                    </label>
                    <Show when={error()}>{(e) => <p class="notice error">{e()}</p>}</Show>
                    <button type="submit">Done cooking</button>
                </form>
            </Show>
        </section>
    );
}

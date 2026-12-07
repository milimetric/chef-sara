import { useNavigate } from '@solidjs/router';
import { For, Show, createMemo, createSignal } from 'solid-js';
import { getSearchIndex, pictureUrl, type SearchEntry } from '../lib/recipes';

// A plain GET form to /search (works without JavaScript), enhanced with
// suggestions as you type: titles first, then ingredient matches.
export default function SearchBox() {
    const navigate = useNavigate();
    const [text, setText] = createSignal('');
    const [index, setIndex] = createSignal<SearchEntry[]>([]);
    const [open, setOpen] = createSignal(false);
    const [active, setActive] = createSignal(-1);

    let requested = false;
    const loadIndex = () => {
        if (requested) return;
        requested = true;
        getSearchIndex().then(setIndex, () => (requested = false));
    };

    // match at the start of a word, so "gar" finds garlic but not sugar
    const matches = createMemo(() => {
        const t = text().trim();
        if (!t) return [];
        const word = new RegExp(`(^|[^\\p{L}\\p{N}])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu');
        const byTitle = index().filter((e) => word.test(e.title));
        const byIngredient = index().filter((e) => !byTitle.includes(e) && word.test(e.ingredients));
        return [...byTitle, ...byIngredient].slice(0, 8);
    });
    const showing = () => open() && matches().length > 0;

    const go = (url: string) => {
        setOpen(false);
        setActive(-1);
        setText('');
        navigate(url);
    };

    const onKeyDown = (e: KeyboardEvent) => {
        const n = matches().length;
        if (e.key === 'ArrowDown' && n) {
            e.preventDefault();
            setOpen(true);
            setActive((active() + 1) % n);
        } else if (e.key === 'ArrowUp' && n) {
            e.preventDefault();
            setActive(active() <= 0 ? n - 1 : active() - 1);
        } else if (e.key === 'Escape') {
            setOpen(false);
            setActive(-1);
        }
    };

    const onSubmit = (e: SubmitEvent) => {
        e.preventDefault();
        const picked = showing() ? matches()[active()] : undefined;
        if (picked) go(`/recipe/details/${picked.id}`);
        else if (text().trim()) go(`/search?q=${encodeURIComponent(text().trim())}`);
    };

    return (
        // <search> is the landmark; role="search" would pull in Pico's
        // input-group pill styling, which fights the dropdown.
        <search>
        <form action="/search" method="get" class="search-box" onSubmit={onSubmit}>
            <input
                type="search"
                name="q"
                placeholder="Find a recipe or ingredient"
                aria-label="Search recipes"
                autocomplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-controls="search-suggestions"
                aria-expanded={showing() ? 'true' : 'false'}
                aria-activedescendant={active() >= 0 ? `suggestion-${active()}` : undefined}
                value={text()}
                onFocus={() => { loadIndex(); setOpen(true); }}
                onInput={(e) => { setText(e.currentTarget.value); setActive(-1); setOpen(true); }}
                onKeyDown={onKeyDown}
                onBlur={() => setOpen(false)}
            />
            <Show when={showing()}>
                {/* pointerdown keeps focus in the input, so blur doesn't close the
                        list before a click lands */}
                <ul id="search-suggestions" role="listbox" onPointerDown={(e) => e.preventDefault()}>
                    <For each={matches()}>
                        {(m) => {
                            const i = () => matches().indexOf(m);
                            return (
                                <li
                                    id={`suggestion-${i()}`}
                                    role="option"
                                    aria-selected={active() === i() ? 'true' : 'false'}
                                    onPointerEnter={() => setActive(i())}
                                    onClick={() => go(`/recipe/details/${m.id}`)}
                                >
                                    <img src={pictureUrl(m.picture_id)} alt="" />
                                    <span>{m.title}</span>
                                </li>
                            );
                        }}
                    </For>
                </ul>
            </Show>
        </form>
        </search>
    );
}

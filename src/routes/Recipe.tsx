import type { RouteDefinition, RouteProps } from '@solidjs/router';
import { For, Show, createMemo } from 'solid-js';
import { viewRecipe } from '../lib/recipes';

export const route = {
  preload: ({ params }) => void viewRecipe(Number(params.id)),
} satisfies RouteDefinition;

export default function Recipe(props: RouteProps<'/recipe/details/:id'>) {
  const recipe = createMemo(() => viewRecipe(Number(props.params.id)));

  return (
    <Show when={recipe()} fallback={<p>No such recipe.</p>}>
      {(r) => (
        <article>
          <header>
            <h2>{r().title}</h2>
            <small>serves {r().serves_min === r().serves_max ? r().serves_min : `${r().serves_min}-${r().serves_max}`} · {r().view_count} views</small>
          </header>
          <ul class="ingredients">
            <For each={r().ingredients}>
              {(i) => (
                <Show when={i.amount !== null} fallback={<li class="heading">{i.ingredient.replace(/[[\]]/g, '')}</li>}>
                  <li>
                    <span class="amount">{i.amount}</span>
                    <span class="unit">{i.amount_type}</span>
                    <span>{i.ingredient}</span>
                  </li>
                </Show>
              )}
            </For>
          </ul>
          {/* steps were stored with <br/> for newlines; render as text, never HTML */}
          <p class="steps">{r().steps.replaceAll('<br/>', '\n')}</p>
          <Show when={r().references.length}>
            <h4>Links</h4>
            <ul>
              <For each={r().references}>{(l) => <li><a href={l.link}>{l.name}</a></li>}</For>
            </ul>
          </Show>
        </article>
      )}
    </Show>
  );
}

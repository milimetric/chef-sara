import { pictureUrl, type RecipeSummary } from '../lib/recipes';

export default function RecipeCard(props: { recipe: RecipeSummary }) {
    const r = () => props.recipe;
    return (
        <a href={`/recipe/details/${r().id}`} class="recipe-card">
            <article>
                <header>
                    <strong>{r().title}</strong>
                    <span class="leaf" aria-hidden="true" />
                </header>
                <div class="photo">
                    <img src={pictureUrl(r().picture_id)} alt="" loading="lazy" />
                    <small class="views" aria-label={`${r().view_count} ${r().view_count === 1 ? 'view' : 'views'}`}>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                            <circle cx="12" cy="12" r="3" />
                        </svg>
                        {r().view_count}
                    </small>
                </div>
            </article>
        </a>
    );
}

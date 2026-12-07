// Ingredient lines <-> rows, the same way the original app did it
// (database.py updateIngredients), so old and new data look alike.

export type IngredientRow = { amount: string | null; amount_type: string | null; ingredient: string };

const hasDigit = /\d/;
const startsWithNumber = /^[\d½⅓⅔¼¾⅛]/;

// "1 1/2 cups flour" -> amount "1 1/2", type "cups", ingredient "flour".
// "[Sauce]" -> a section heading (amount and type null).
// Lines that don't start with a number ("Salt to taste") stay whole; the
// original split those too, which showed "Salt" as an amount.
export function parseIngredient(line: string): IngredientRow {
    const text = line.trim();
    if (text.startsWith('[')) return { amount: null, amount_type: null, ingredient: text };
    const parts = text.split(/\s+/);
    if (parts.length < 3 || !startsWithNumber.test(text)) return { amount: '', amount_type: '', ingredient: text };
    if (parts.length === 3 || !hasDigit.test(parts[1])) {
        return { amount: parts[0], amount_type: parts[1], ingredient: parts.slice(2).join(' ') };
    }
    return { amount: `${parts[0]} ${parts[1]}`, amount_type: parts[2], ingredient: parts.slice(3).join(' ') };
}

export function formatIngredient(row: IngredientRow): string {
    if (row.amount === null) return row.ingredient;
    return [row.amount, row.amount_type, row.ingredient].filter(Boolean).join(' ');
}

// "example.com/x" -> { link: "https://example.com/x", name: "example.com" }
export function parseLink(line: string) {
    const text = line.trim();
    const link = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
    try {
        const url = new URL(link);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
        return { link: url.href, name: url.hostname };
    } catch {
        return null;
    }
}

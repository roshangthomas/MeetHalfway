const MAX_PRICE_LEVEL = 4;
const FREE_LABEL = 'Free';

/** Places API (New) `priceLevel` enum → 0 (free) … 4 (very expensive). */
const API_PRICE_LEVELS: Readonly<Record<string, number>> = {
    PRICE_LEVEL_FREE: 0,
    PRICE_LEVEL_INEXPENSIVE: 1,
    PRICE_LEVEL_MODERATE: 2,
    PRICE_LEVEL_EXPENSIVE: 3,
    PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

/** Returns 0–4, or null when the API gave no (or an unspecified) price level. */
export function priceLevelFromApi(level?: string): number | null {
    if (level === undefined) {
        return null;
    }
    return API_PRICE_LEVELS[level] ?? null;
}

/** '$'…'$$$$' for 1–4, 'Free' for 0, '' when unknown. */
export function renderPriceLevelText(priceLevel: number | null | undefined): string {
    if (priceLevel === null || priceLevel === undefined || priceLevel < 0) return '';
    if (priceLevel === 0) return FREE_LABEL;
    return '$'.repeat(Math.min(priceLevel, MAX_PRICE_LEVEL));
}

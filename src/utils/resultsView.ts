import { RESULTS_COPY, SEARCH_COPY, SPLIT_COPY } from '../constants';
import type { Restaurant } from '../types';
import { getSpecificType } from './formatting';
import { renderPriceLevelText } from './priceLevel';
import type { RestaurantFilters } from './sortRestaurants';
import { splitAccessibilityLabel } from './split';

/** Highest price level the Places API reports (very expensive). */
const MAX_PRICE_LEVEL = 4;

/** Filters that let every place through. */
export const DEFAULT_RESULT_FILTERS: RestaurantFilters = {
    minRating: 0,
    minReviews: 0,
    maxPrice: MAX_PRICE_LEVEL,
};

/** Sheet header, e.g. "20 places in the middle". */
export function placesCountTitle(count: number): string {
    return RESULTS_COPY.placesInTheMiddle(count);
}

/** How many filters currently narrow the list. */
export function countActiveFilters(filters: RestaurantFilters): number {
    return [
        filters.minRating > DEFAULT_RESULT_FILTERS.minRating,
        filters.minReviews > DEFAULT_RESULT_FILTERS.minReviews,
        filters.maxPrice < DEFAULT_RESULT_FILTERS.maxPrice,
    ].filter(Boolean).length;
}

/** "Filters", or "Filters (2)" while two filters are active. */
export function filtersChipLabel(activeCount: number): string {
    return activeCount > 0 ? RESULTS_COPY.filtersWithCount(activeCount) : RESULTS_COPY.FILTERS;
}

const formatCount = (count: number): string => count.toLocaleString('en-US');

export interface RestaurantMeta {
    /** "4.6", shown bold after a star; null hides the star. */
    ratingText: string | null;
    /** "(234) · $$$ · Bar", leaving out unknown parts. */
    detailsText: string;
}

/** Result row meta line: ★ 4.6 (234) · $$$ · Bar. */
export function restaurantMeta(restaurant: Restaurant): RestaurantMeta {
    const details = [
        restaurant.totalRatings === null ? '' : RESULTS_COPY.reviewCount(formatCount(restaurant.totalRatings)),
        renderPriceLevelText(restaurant.priceLevel),
        getSpecificType(restaurant.types) ?? '',
    ].filter((part) => part.length > 0);

    return {
        ratingText: restaurant.rating === null ? null : restaurant.rating.toFixed(1),
        detailsText: details.join(SEARCH_COPY.DETAIL_SEPARATOR),
    };
}

const priceForScreenReader = (priceLevel: number | null): string | null => {
    if (priceLevel === null || priceLevel < 0) {
        return null;
    }
    return priceLevel === 0 ? RESULTS_COPY.A11Y_FREE : RESULTS_COPY.a11yPriceLevel(priceLevel, MAX_PRICE_LEVEL);
};

/** Screen-reader label for a whole result row: rank, name, details, then the travel split. */
export function resultRowAccessibilityLabel(restaurant: Restaurant, rank: number): string {
    const ratingParts = [
        restaurant.rating === null ? null : RESULTS_COPY.a11yRating(restaurant.rating.toFixed(1)),
        restaurant.totalRatings === null ? null : RESULTS_COPY.a11yReviews(formatCount(restaurant.totalRatings)),
    ].filter((part): part is string => part !== null);

    return [
        RESULTS_COPY.a11yRank(rank, restaurant.name),
        ratingParts.length > 0 ? ratingParts.join(SEARCH_COPY.LIST_SEPARATOR) : null,
        priceForScreenReader(restaurant.priceLevel),
        getSpecificType(restaurant.types),
        splitAccessibilityLabel(restaurant.travel),
    ]
        .filter((part): part is string => part !== null && part.length > 0)
        .join(SPLIT_COPY.A11Y_SEPARATOR);
}

/** Label for a row's heart button; its saved state is reported separately. */
export function saveButtonLabel(name: string): string {
    return RESULTS_COPY.save(name);
}

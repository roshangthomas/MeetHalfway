import { Restaurant, SortOption } from '../types';

export interface RestaurantFilters {
    minRating: number;
    minReviews: number;
    maxPrice: number;
}

type Direction = 'asc' | 'desc';

/** Compares two possibly-unknown numbers; unknown values always sort last, never as NaN. */
const compareKnownFirst = (a: number | null, b: number | null, direction: Direction): number => {
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return direction === 'asc' ? a - b : b - a;
};

const userDistance = (restaurant: Restaurant): number | null => restaurant.travel[0]?.distanceMeters ?? null;

const COMPARATORS: Record<SortOption, (a: Restaurant, b: Restaurant) => number> = {
    recommended: (a, b) => b.score - a.score,
    distance: (a, b) => compareKnownFirst(userDistance(a), userDistance(b), 'asc'),
    rating: (a, b) => compareKnownFirst(a.rating, b.rating, 'desc'),
    price: (a, b) => compareKnownFirst(a.priceLevel, b.priceLevel, 'asc'),
    travelTimeDiff: (a, b) => compareKnownFirst(a.maxTimeDifference, b.maxTimeDifference, 'asc'),
};

/** Returns a new, sorted list; ties keep their ranking order. */
export function sortRestaurants(restaurants: Restaurant[], option: SortOption): Restaurant[] {
    return [...restaurants].sort(COMPARATORS[option]);
}

/** Rating and review filters exclude unknown values; the price filter keeps unknown prices. */
export function filterRestaurants(restaurants: Restaurant[], filters: RestaurantFilters): Restaurant[] {
    return restaurants.filter((restaurant) => {
        if (filters.minRating > 0 && (restaurant.rating === null || restaurant.rating < filters.minRating)) {
            return false;
        }
        if (filters.minReviews > 0 && (restaurant.totalRatings === null || restaurant.totalRatings < filters.minReviews)) {
            return false;
        }
        return restaurant.priceLevel === null || restaurant.priceLevel <= filters.maxPrice;
    });
}

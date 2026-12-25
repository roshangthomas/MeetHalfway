import type { PlaceCategory } from '../types';

export const formatAddressForDisplay = (address: string | null): string => {
    if (!address) return 'Current Location';

    const parts = address.split(',').map(part => part.trim());

    if (parts.length >= 3) {
        return parts.slice(Math.max(0, parts.length - 3)).join(', ');
    }

    return address;
};

// --- Type display ---
// Types that are completely uninformative — always hidden
const HIDDEN_TYPES = new Set([
    'point_of_interest', 'establishment', 'food', 'store', 'place',
]);

// Friendly display names for common types
const TYPE_DISPLAY_NAMES: Record<string, string> = {
    meal_takeaway: 'Takeout',
    meal_delivery: 'Delivery',
    night_club: 'Night Club',
    shopping_mall: 'Shopping',
    movie_theater: 'Movie Theater',
};

const capitalize = (s: string): string =>
    s.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export const getSpecificType = (types?: string[]): string | null => {
    if (!types || types.length === 0) return null;
    // Find the first type that isn't completely hidden
    const useful = types.find(t => !HIDDEN_TYPES.has(t));
    if (!useful) return null;
    if (TYPE_DISPLAY_NAMES[useful]) return TYPE_DISPLAY_NAMES[useful];
    return capitalize(useful.replace(/_/g, ' '));
};

// --- Travel mode icon mapping ---
export const TRAVEL_MODE_ICONS = {
    walking: 'male',
    transit: 'bus',
    bicycling: 'bicycle',
    driving: 'car',
} as const;

// --- Place category icon mapping (Ionicons) ---
const PLACE_CATEGORY_ICONS = {
    restaurant: 'restaurant',
    cafe: 'cafe',
    park: 'leaf',
    bar: 'wine',
    shopping_mall: 'bag-handle',
    movie_theater: 'film',
} as const satisfies Record<PlaceCategory, string>;

const CATEGORY_ICON_ENTRIES = Object.entries(PLACE_CATEGORY_ICONS);
const DEFAULT_PLACE_ICON = 'location';

export type PlaceIconName = (typeof PLACE_CATEGORY_ICONS)[PlaceCategory] | typeof DEFAULT_PLACE_ICON;

/** Icon for a venue's first recognised type, counting subtypes such as `sushi_restaurant` or `wine_bar`. */
export const getPlaceIcon = (types: string[]): PlaceIconName => {
    for (const type of types) {
        const match = CATEGORY_ICON_ENTRIES.find(([category]) => type === category || type.endsWith(`_${category}`));
        if (match) return match[1];
    }
    return DEFAULT_PLACE_ICON;
};

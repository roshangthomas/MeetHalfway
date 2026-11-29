import { SEARCH_COPY, SPLIT_COPY, TRAVEL_MODE_CONFIG } from '../constants';
import { PLACE_CATEGORY_LABELS, type PlaceCategory, type TravelMode } from '../types';

/** Category keys in their standard display order. */
const CATEGORY_ORDER = Object.keys(PLACE_CATEGORY_LABELS).filter((key): key is PlaceCategory => key in PLACE_CATEGORY_LABELS);

/** Home sheet title: "two" for a pair, "all" once a third person is added. */
export function homeTitle(othersCount: number): string {
    return othersCount >= 2 ? SEARCH_COPY.HOME_TITLE_GROUP : SEARCH_COPY.HOME_TITLE_PAIR;
}

/** Results summary bar: "You and Them", or "You and {n} others" for a group. */
export function participantsSummary(othersCount: number): string {
    return othersCount >= 2 ? SEARCH_COPY.youAndOthers(othersCount) : SEARCH_COPY.YOU_AND_THEM;
}

/** Name for participant `index` (0 = the user) in a search with `participantCount` people. */
export function participantLabel(index: number, participantCount: number): string {
    if (index === 0) {
        return SEARCH_COPY.YOU;
    }
    return participantCount <= 2 ? SEARCH_COPY.THEM : SEARCH_COPY.person(index + 1);
}

/** Selected categories as one label in standard order, e.g. "Restaurants, Bars". */
export function categoriesLabel(categories: readonly PlaceCategory[]): string {
    return CATEGORY_ORDER.filter((category) => categories.includes(category))
        .map((category) => PLACE_CATEGORY_LABELS[category])
        .join(SEARCH_COPY.LIST_SEPARATOR);
}

/** Results summary second line, e.g. "Drive · Restaurants, Bars". */
export function modeAndCategoriesLine(mode: TravelMode, categories: readonly PlaceCategory[]): string {
    const modeLabel = TRAVEL_MODE_CONFIG[mode].label;
    const categoryText = categoriesLabel(categories);
    return categoryText ? `${modeLabel}${SEARCH_COPY.DETAIL_SEPARATOR}${categoryText}` : modeLabel;
}

/** First part of an address ("2145 Mission St, San Francisco" → "2145 Mission St"). */
const placeName = (address: string): string => address.split(',')[0].trim();

/** "A and B", "A, B and C". */
const joinList = (items: readonly string[]): string =>
    items.length <= 1
        ? items.join('')
        : `${items.slice(0, -1).join(SEARCH_COPY.LIST_SEPARATOR)}${SEARCH_COPY.LIST_FINAL_SEPARATOR}${items[items.length - 1]}`;

/** Loading card subtitle, e.g. "2145 Mission St and Lake Merritt, by car". */
export function searchSubtitle(userAddress: string, otherAddresses: readonly string[], mode: TravelMode): string {
    const userPlace = placeName(userAddress) || SEARCH_COPY.CURRENT_LOCATION;
    const otherPlaces = otherAddresses.map(placeName).filter((place) => place.length > 0);
    return SEARCH_COPY.subtitle(joinList([userPlace, ...otherPlaces]), TRAVEL_MODE_CONFIG[mode].phrase);
}

/** Travel time for display: "14 min", or "—" when unknown. */
export function formatMinutes(minutes: number | null): string {
    return minutes === null ? SPLIT_COPY.UNKNOWN_MINUTES : SPLIT_COPY.minutes(Math.max(0, Math.round(minutes)));
}

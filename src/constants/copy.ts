/** User-facing copy for the redesigned Home, Loading and Results screens. */

export const SEARCH_COPY = {
    YOU: 'You',
    THEM: 'Them',
    /** Fallback when the user's address has not been resolved yet. */
    CURRENT_LOCATION: 'Current location',
    HOME_TITLE_PAIR: 'Where are you two meeting?',
    HOME_TITLE_GROUP: 'Where are you all meeting?',
    YOU_AND_THEM: 'You and Them',
    youAndOthers: (othersCount: number) => `You and ${othersCount} others`,
    AND: 'and',
    othersCount: (othersCount: number) => `${othersCount} others`,
    /** Other people in a group of 3–4, numbered from 2 (the user is person 1). */
    person: (position: number) => `Person ${position}`,
    DETAIL_SEPARATOR: ' · ',
    LIST_SEPARATOR: ', ',
    LIST_FINAL_SEPARATOR: ' and ',
    subtitle: (places: string, modePhrase: string) => `${places}, ${modePhrase}`,
} as const;

export const SPLIT_COPY = {
    EVEN: 'Even split',
    UNKNOWN_MINUTES: '—',
    minutes: (minutes: number) => `${minutes} min`,
    apart: (minutes: number) => `${minutes} min apart`,
    /** "You 14 min" */
    personMinutes: (name: string, minutesText: string) => `${name} ${minutesText}`,
    // Screen-reader wording: whole words instead of "min" and "—".
    A11Y_UNKNOWN: 'travel time unknown',
    a11yMinutes: (minutes: number) => (minutes === 1 ? '1 minute' : `${minutes} minutes`),
    a11yApart: (minutes: number) => (minutes === 1 ? '1 minute apart' : `${minutes} minutes apart`),
    a11yPerson: (name: string, timeText: string) => `${name}, ${timeText}`,
    A11Y_SEPARATOR: '. ',
} as const;

export const SEARCH_PROGRESS_COPY = {
    TITLE: 'Finding the middle',
    STEP_ROUTE: 'Route between you',
    STEP_MIDPOINT: 'Halfway point',
    STEP_TRAVEL_TIMES: 'Checking travel times',
    CANCEL: 'Cancel',
    countOf: (completed: number, total: number) => `${completed} of ${total}`,
} as const;

export const RESULTS_COPY = {
    placesInTheMiddle: (count: number) => (count === 1 ? '1 place in the middle' : `${count} places in the middle`),
    SORT_BEST_MATCH: 'Best match',
    SORT_FAIREST: 'Fairest',
    SORT_TOP_RATED: 'Top rated',
    FILTERS: 'Filters',
    filtersWithCount: (count: number) => `Filters (${count})`,
    FILTERS_HINT: 'Opens rating, review and price filters',
    NO_FILTER_MATCHES: 'No restaurants match your current filters. Try adjusting your filters to see more results.',
    /** Read before the place pinned above the list after its map pin is tapped. */
    SELECTED_PLACE: 'Selected place',
    BACK: 'Back',
    EDIT: 'Edit',
    EDIT_HINT: 'Goes back to change the search',
    OPEN_DETAILS_HINT: 'Opens place details',
    save: (name: string) => `Save ${name}`,
    SHEET_HANDLE: 'Results list',
    SHEET_HANDLE_HINT: 'Swipe up or down to show more or less of the list',
    reviewCount: (count: string) => `(${count})`,
    // Screen-reader wording.
    a11yRank: (rank: number, name: string) => `${rank}. ${name}`,
    a11yRating: (rating: string) => `Rated ${rating}`,
    a11yReviews: (count: string) => (count === '1' ? '1 review' : `${count} reviews`),
    A11Y_FREE: 'Free',
    a11yPriceLevel: (level: number, max: number) => `Price level ${level} of ${max}`,
} as const;

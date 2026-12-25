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
    // Screen-reader wording for each step's status.
    STATUS_DONE: 'done',
    STATUS_ACTIVE: 'in progress',
    STATUS_PENDING: 'not started',
    a11yStep: (label: string, status: string, value: string | null) =>
        value ? `${label}, ${status}, ${value}` : `${label}, ${status}`,
    PROGRESS: 'Search progress',
} as const;

export const HOME_COPY = {
    CHANGE: 'Change',
    changeLabel: (address: string) => `Your location, ${address}. Change`,
    CHANGE_HINT: 'Opens a screen to change your starting location',
    /** A person's row before they have an address. */
    ADD_LOCATION: 'Add location',
    /** "Them, 300 Webster St" or "Them, Add location". */
    personRowLabel: (name: string, address: string) => `${name}, ${address}`,
    EDIT_LOCATION_HINT: 'Opens a search for this person’s starting address',
    /** The search field while one person's address is being looked up. */
    addressFieldLabel: (name: string) => `Address for ${name}`,
    DONE: 'Done',
    DONE_HINT: 'Keeps what you typed and goes back to everyone’s locations',
    ADD_PERSON: 'Add person',
    ADD_PERSON_HINT: 'Adds another person to the search',
    removePerson: (name: string) => `Remove ${name}`,
    REMOVE_PERSON_HINT: 'Removes this person from the search',
    FIND: 'Find the middle',
    FIND_HINT: 'Searches for places that are fair for everyone',
    travelModeLabel: (mode: string) => `Travel mode, ${mode}`,
    TRAVEL_MODE_HINT: 'Opens the travel mode choices',
    categoriesLabel: (categories: string) => `Places, ${categories}`,
    CATEGORIES_HINT: 'Opens the place type choices',
    TRAVEL_MODE_TITLE: 'How are you getting there?',
    CATEGORIES_TITLE: 'What kind of place?',
    LAST_CATEGORY_HINT: 'At least one type of place stays selected',
    PRECISION_HINT: 'Asks to use your precise location',
} as const;

/** Address search: the suggestion list on Home and on the location screens. */
export const ADDRESS_SEARCH_COPY = {
    PLACEHOLDER: 'Search for an address or place',
    HINT: 'Type a street address, a business or a landmark.',
    SEARCHING: 'Searching…',
    noMatches: (text: string) => `No matches for “${text.trim()}”`,
    NO_MATCHES_HINT: 'Check the spelling, or try a nearby street or landmark.',
    CLEAR: 'Clear',
    CLEAR_HINT: 'Clears the address so you can type a new one',
    SELECT_HINT: 'Uses this place as the starting point',
    /** Screen-reader text for one suggestion: name, area and distance. */
    suggestionLabel: (parts: readonly (string | null)[]) => parts.filter(Boolean).join(', '),
    // Distance from the user, shown on the right of each suggestion.
    miles: (value: string) => `${value} mi`,
    kilometres: (value: string) => `${value} km`,
    metres: (value: string) => `${value} m`,
    // Screen-reader wording: whole words instead of "mi", "km" and "m".
    a11yMiles: (value: string) => `${value} miles away`,
    a11yKilometres: (value: string) => `${value} kilometres away`,
    a11yMetres: (value: string) => `${value} metres away`,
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
    SHOW_MORE: 'Show more',
    SHOW_MORE_HINT: 'Adds more places near the middle and ranks them with these',
    LOADING_MORE: 'Checking travel times…',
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
    a11yMoreReady: (count: number) => `Travel times ready for ${count} places`,
    a11yRank: (rank: number, name: string) => `${rank}. ${name}`,
    a11yRating: (rating: string) => `Rated ${rating}`,
    a11yReviews: (count: string) => (count === '1' ? '1 review' : `${count} reviews`),
    A11Y_FREE: 'Free',
    a11yPriceLevel: (level: number, max: number) => `Price level ${level} of ${max}`,
} as const;

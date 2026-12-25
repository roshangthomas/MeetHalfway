export const ERROR_MESSAGES = {
    USER_LOCATION_UNAVAILABLE: 'Unable to get your current location. Please check your location permissions.',
    LOCATION_SERVICES: 'Failed to get your location. Please enable location services.',
    LOCATION_PERMISSION_DENIED: 'Location permission was denied. Please enable location services to use this feature or set your location manually.',
    LOCATION_PRECISION_LIMITED: 'Using approximate location. For better accuracy, enable precise location in settings.',
    PARTNER_LOCATION_INVALID: 'Unable to find that location. Please enter a valid address.',
    GEOCODING_FAILED: 'Failed to convert address to coordinates. Please enter a valid address.',
    RESTAURANT_SEARCH_FAILED: 'Failed to find meeting places. Please try again.',
    MORE_PLACES_FAILED: "Couldn't load more places. Please try again.",
    NO_VENUES_FOUND: 'No venues found near the midpoint.',
    NO_PLACES_FOUND: 'No places found near the midpoint. Try different categories or locations.',
    NO_PLACES_FOUND_GENERIC: 'No places found. Try different categories or locations.',
    API_KEY_INVALID: 'API key is invalid or expired. Please check your configuration.',
    API_QUOTA_EXCEEDED: 'API request limit exceeded. Please try again later.',
    NETWORK_ERROR: 'Network error. Please check your internet connection and try again.',
    SERVER_ERROR: 'The server encountered an error. Please try again later.',
    REQUEST_TIMEOUT: 'The request timed out. Please check your connection and try again.',
    INVALID_REQUEST: 'The request could not be completed. Please check the locations and try again.',
    SEARCH_CANCELLED: 'The search was cancelled.',
    UNKNOWN_ERROR: 'Something went wrong. Please try again.',
    PLACE_DETAILS_FAILED: "Couldn't load this place's hours and phone number.",
    PLACE_NOT_FOUND: 'Google no longer lists this place, so its hours and phone number aren\'t available. It may have closed.',
    DIRECTIONS_FAILED: 'Failed to calculate directions. Please try a different location or travel mode.',
    ROUTE_NOT_FOUND: 'No route found between locations. Please try a different location or travel mode.',
    LOCATION_TIMEOUT: 'Finding your location took too long. Try again or enter your location manually.',
    ENTER_YOUR_LOCATION: 'Please enter your location.',
    MIN_REVIEWS_INVALID: 'Please enter a valid number (0 or greater)',
    OFFLINE_TITLE: 'No Internet Connection',
    OFFLINE_BODY: 'Please check your WiFi or cellular connection',
    UNEXPECTED_ERROR_TITLE: 'Something went wrong',
    UNEXPECTED_ERROR_BODY: 'The app hit an unexpected problem. Try again, or go back to Home.',
    ACTION_UNAVAILABLE_TITLE: "Can't Do That Right Now",
    PHONE_CALL_FAILED: "This device couldn't start a phone call.",
    OPEN_MAPS_FAILED: "This device couldn't open a maps app.",
    DIRECTIONS_START_UNKNOWN: 'Your starting location is unknown, so directions can\'t be opened. Set your location on the Home screen and search again.',
} as const;

export const INFO_MESSAGES = {
    DETECTING_LOCATION: 'Detecting location...',
    GETTING_LOCATION: 'Getting your location...',
    LOADING_DETAILS: 'Loading details...',
    PRECISE_LOCATION_TITLE: 'Precise Location Needed',
    PRECISE_LOCATION_BODY: 'For better accuracy, please enable precise location in your device settings.',
    /** Shown for (and passed back from ChangeLocation as) the device's own location. */
    CURRENT_LOCATION: 'Current Location',
    HOURS_NOT_AVAILABLE: 'Hours not available',
    /** Shown in place of a travel time or distance the APIs could not provide. */
    UNKNOWN_VALUE: '—',
    TRAVEL_TIME_UNKNOWN: 'travel time unknown',
    SEARCH_IN_PROGRESS: 'Sit tight, finding some recs',
    SEARCH_TAKING_LONGER: 'Taking longer than expected...',
} as const;

export const FAIRNESS_LABELS = {
    'very-fair': 'Very Fair',
    fair: 'Somewhat Fair',
    uneven: 'Uneven',
} as const;

/** Labels for buttons and other actions. */
export const ACTION_LABELS = {
    CANCEL: 'Cancel',
    OPEN_SETTINGS: 'Open Settings',
    TRY_AGAIN: 'Try Again',
    ENTER_LOCATION_MANUALLY: 'Enter Location Manually',
    GO_HOME: 'Go to Home',
    RETURN_TO_SEARCH: 'Return to Search',
} as const;

export const NO_RESULTS_COPY = {
    TITLE: 'No Results Found',
    ERROR_TITLE: "Couldn't Complete the Search",
    SUGGESTION: 'Please try:',
    TIPS: [
        'Selecting different venue categories',
        'Changing your travel mode',
        'Searching with different locations',
    ],
    TRY_AGAIN_HINT: 'Returns to your search with the same people and settings',
    /** Read out when the screen opens. */
    announcement: (title: string, message: string) => `${title}. ${message}`,
    bullet: (tip: string) => `• ${tip}`,
} as const;

/** Restaurant detail screen. */
export const DETAIL_COPY = {
    OPEN: 'Open',
    CLOSED: 'Closed',
    TRAVEL_COMPARISON: 'Travel Comparison',
    todayHours: (hours: string) => `Today: ${hours}`,
    SEE_ALL_HOURS: 'See all',
    HIDE_HOURS: 'Hide',
    GET_DIRECTIONS: 'Get Directions',
    // Screen-reader wording.
    A11Y_OPEN: 'Open now',
    A11Y_CLOSED: 'Closed now',
    a11yHoursToggle: (todayHours: string) => `Opening hours. Today: ${todayHours}`,
    HOURS_TOGGLE_HINT: 'Shows or hides the hours for every day',
    a11yHoursRow: (day: string, hours: string) => `${day}: ${hours}`,
    a11yTodayHoursRow: (day: string, hours: string) => `Today, ${day}: ${hours}`,
    a11yTravel: (name: string, duration: string, distance: string | null) =>
        distance ? `${name}: ${duration}, ${distance}` : `${name}: ${duration}`,
    a11yAddress: (address: string) => `Address: ${address}`,
    ADDRESS_HINT: 'Opens this place in your maps app',
    a11yPhone: (phoneNumber: string) => `Call ${phoneNumber}`,
    DIRECTIONS_HINT: 'Opens directions from your starting point in your maps app',
    share: (placeName: string) => `Share ${placeName}`,
    SHARE_HINT: 'Opens the share sheet with a map link to this place',
    call: (placeName: string) => `Call ${placeName}`,
    RETRY_DETAILS_HINT: "Loads this place's hours and phone number again",
} as const;

/** Location permission and change-location screens. */
export const LOCATION_COPY = {
    PERMISSION_TITLE: 'Location Access',
    PERMISSION_EXPLANATION:
        "We need your location to find places that are halfway between you and your friend's location.",
    STEP_ENABLE_TITLE: 'Enable Location Access',
    OPEN_LOCATION_SETTINGS: 'Open Location Settings',
    ALREADY_ENABLED: "I've already enabled location",
    STEP_APPLY_TITLE: 'Apply New Settings',
    REFRESH_APP: 'Refresh App',
    GO_BACK: 'Go back',
    OR: 'OR',
    SUBMIT_LOCATION: 'Submit Location',
    ACCESS_REQUIRED_TITLE: 'Location Access Required',
    ACCESS_REQUIRED_BODY: 'To use your current location, please enable location permissions for this app.',
    MANUAL_ALTERNATIVE: 'Alternatively, you can manually enter your location below.',
    YOUR_LOCATION_LABEL: 'Your Location:',
    SET_MY_LOCATION: 'Set My Location',
    USE_CURRENT_LOCATION: 'Use My Current Location',
    ADDRESS_PLACEHOLDER: 'Enter your location...',
    // Screen-reader wording.
    a11yStep: (step: number, title: string) => `Step ${step}: ${title}`,
    OPEN_SETTINGS_HINT: 'Opens the settings where location access is turned on',
    ALREADY_ENABLED_HINT: 'Goes to the step that applies the new setting',
    REFRESH_APP_HINT: 'Starts again from the Home screen with location access',
    GO_BACK_HINT: 'Returns to the step that opens location settings',
    SUBMIT_HINT: 'Looks up this address and uses it as your starting point',
    USE_CURRENT_LOCATION_HINT: "Uses this device's location as your starting point",
    PRECISE_LOCATION_HINT: 'Asks to turn on precise location',
} as const;

/** Screen-reader labels for controls that have no visible text of their own. */
export const ACCESSIBILITY_LABELS = {
    MIN_RATING_SLIDER: 'Minimum rating',
    MAX_PRICE_SLIDER: 'Maximum price level',
    MIN_REVIEWS_INPUT: 'Minimum number of reviews',
    CLOSE_FILTERS: 'Close filters',
    SAVE_PLACE: 'Save place',
    PREVIOUS_PHOTO: 'Previous photo',
    NEXT_PHOTO: 'Next photo',
    photoPosition: (position: number, count: number) => `Photo ${position} of ${count}`,
    /** "Rated 4.5 out of 5, 146 reviews"; pass null to leave the count out. */
    rating: (rating: string, reviewCount: number | null) => {
        const ratingText = `Rated ${rating} out of 5`;
        if (reviewCount === null) {
            return ratingText;
        }
        return `${ratingText}, ${reviewCount === 1 ? '1 review' : `${reviewCount} reviews`}`;
    },
    fairness: (level: string) => `Fairness: ${level}`,
    CANCEL_SEARCH: 'Cancel search',
} as const;

export const ACCESSIBILITY_HINTS = {
    RETRY_LOCATION: 'Tries to detect your location again',
    ENTER_LOCATION_MANUALLY: 'Opens a screen where you can type your starting address',
} as const;

/** The results filter sheet. */
export const FILTER_COPY = {
    TITLE: 'Filter Restaurants',
    MIN_RATING: 'Minimum Rating',
    starsOrMore: (stars: number) => (stars === 1 ? '1 star or more' : `${stars} stars or more`),
    MIN_REVIEWS: 'Minimum Reviews',
    REVIEWS_PLACEHOLDER: '0',
    REVIEWS_OR_MORE: 'reviews or more',
    MAX_PRICE: 'Maximum Price Level',
    PRICE_SYMBOL: '$',
    /** Screen-reader value of the price slider: "2 of 4". */
    priceLevelOf: (level: number, max: number) => `${level} of ${max}`,
    RESET: 'Reset',
    APPLY: 'Apply Filters',
    // Units the sliders' native accessibility speaks after the value ("3 stars", "1 dollar sign").
    RATING_UNITS: 'stars',
    PRICE_UNITS: 'dollar signs',
} as const;

export const SPLASH_COPY = {
    TITLE: 'Whats Halfway',
    DEFAULT_MESSAGE: 'Getting app ready...',
} as const;

export type ErrorMessageKey = keyof typeof ERROR_MESSAGES;
export type InfoMessageKey = keyof typeof INFO_MESSAGES;

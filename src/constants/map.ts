export const MAP_DELTAS = {
    LATITUDE: 0.0922,
    LONGITUDE: 0.0421,
} as const;

export const SEARCH_RADIUS = {
    /** Venue search radii, tried in order while nothing is found. */
    EXPANDED: [1500, 3000, 5000, 10000, 15000, 20000, 25000, 30000],
    /** Places API (New) caps circle radii at 50 km (search restriction and autocomplete bias). */
    MAX: 50000,
} as const;

/** Spread between the longest and shortest trip (minutes) for each fairness level. */
export const FAIRNESS_THRESHOLDS = {
    VERY_FAIR: 5,
    FAIR: 15,
} as const;

export const MAX_RESULTS = {
    /**
     * Venues whose travel times are measured at a time: by the search, then by each "Show more".
     * Each venue costs one billed Distance Matrix element per participant.
     */
    PER_BATCH: 5,
    PREDICTIONS: 5,
} as const;

/** The user plus up to three others. */
export const MAX_PARTICIPANTS = 4;

export const PARTICIPANT_COLORS = [
    '#4A80F0', // blue (user)
    '#7D67EE', // purple
    '#4CAF50', // green
    '#F5A623', // orange
    '#E91E63', // pink
] as const;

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

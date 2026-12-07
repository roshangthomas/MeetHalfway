import { ADDRESS_SEARCH_COPY } from '../constants/copy';

const METRES_PER_MILE = 1609.344;
const METRES_PER_KILOMETRE = 1000;
/** Shown for anything closer, so a place next door never reads "0.0 mi". */
const MIN_MILES = 0.1;
const MIN_METRES = 10;
/** Below this many units, distances keep one decimal ("2.4 mi"); from it, whole numbers ("14 mi"). */
const WHOLE_UNITS_FROM = 10;
/** Regions whose road distances are in miles. */
const MILE_REGIONS: ReadonlySet<string> = new Set(['US', 'GB', 'LR', 'MM']);

export interface FormattedDistance {
    /** "0.4 mi", "350 m", "12 km". */
    text: string;
    /** The same distance in words, for screen readers. */
    spoken: string;
}

/** True when a locale tag such as "en-US" or "en_GB" names a region that uses miles. */
export function localeUsesMiles(locale: string): boolean {
    const region = locale
        .split(/[-_]/)
        .slice(1)
        .find((subtag) => /^[A-Za-z]{2}$/.test(subtag));
    return region !== undefined && MILE_REGIONS.has(region.toUpperCase());
}

let deviceUsesMilesCache: boolean | null = null;

/** Whether this device's locale measures distance in miles. */
export function deviceUsesMiles(): boolean {
    if (deviceUsesMilesCache === null) {
        try {
            deviceUsesMilesCache = localeUsesMiles(Intl.NumberFormat().resolvedOptions().locale);
        } catch {
            deviceUsesMilesCache = false;
        }
    }
    return deviceUsesMilesCache;
}

/** Rounds to one decimal below WHOLE_UNITS_FROM and to a whole number from it. */
function roundUnits(value: number): string {
    const oneDecimal = Math.round(value * 10) / 10;
    return oneDecimal < WHOLE_UNITS_FROM ? oneDecimal.toFixed(1) : String(Math.round(value));
}

/** A distance in metres as the user's unit: miles, or metres and kilometres. */
export function formatDistance(metres: number, useMiles: boolean = deviceUsesMiles()): FormattedDistance {
    if (useMiles) {
        const value = roundUnits(Math.max(metres / METRES_PER_MILE, MIN_MILES));
        return { text: ADDRESS_SEARCH_COPY.miles(value), spoken: ADDRESS_SEARCH_COPY.a11yMiles(value) };
    }
    const roundedMetres = Math.max(Math.round(metres / MIN_METRES) * MIN_METRES, MIN_METRES);
    if (roundedMetres < METRES_PER_KILOMETRE) {
        const value = String(roundedMetres);
        return { text: ADDRESS_SEARCH_COPY.metres(value), spoken: ADDRESS_SEARCH_COPY.a11yMetres(value) };
    }
    const value = roundUnits(metres / METRES_PER_KILOMETRE);
    return { text: ADDRESS_SEARCH_COPY.kilometres(value), spoken: ADDRESS_SEARCH_COPY.a11yKilometres(value) };
}

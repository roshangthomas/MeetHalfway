import { INFO_MESSAGES } from '../constants/messages';
import { OpeningHours } from '../types';

const MINUTE_MS = 60 * 1000;
const DAYS_PER_WEEK = 7;
/** English names (Place Details is requested with languageCode 'en'), indexed like Date#getDay. */
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** The venue's current day (0 = Sunday), using its UTC offset; the device's day when unknown. */
const getVenueDay = (utcOffsetMinutes: number | null | undefined, now: Date): number =>
    utcOffsetMinutes === null || utcOffsetMinutes === undefined
        ? now.getDay()
        : new Date(now.getTime() + utcOffsetMinutes * MINUTE_MS).getUTCDay();

/**
 * Monday-first position (0 = Monday) of the venue's current day. Only a fallback for lists whose
 * day names cannot be matched: Google warns the order depends on locale.
 */
export function getVenueWeekdayIndex(utcOffsetMinutes: number | null | undefined, now: Date): number {
    return (getVenueDay(utcOffsetMinutes, now) + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
}

/** Splits "Monday: 9:00 AM – 5:00 PM" into its day name and hours text. */
export function splitWeekdayDescription(description: string): { day: string; hours: string } {
    const separatorIndex = description.indexOf(': ');
    if (separatorIndex === -1) {
        return { day: '', hours: description.trim() };
    }
    return {
        day: description.slice(0, separatorIndex).trim(),
        hours: description.slice(separatorIndex + 2).trim(),
    };
}

/**
 * Index of the venue's "today" entry in `weekdayDescriptions`: the entry named after the
 * venue-local weekday, else the Monday-first position. Null when there are no hours.
 */
export function getTodayDescriptionIndex(
    hours: OpeningHours | null | undefined,
    utcOffsetMinutes: number | null | undefined,
    now: Date
): number | null {
    const descriptions = hours?.weekdayDescriptions ?? [];
    if (descriptions.length === 0) {
        return null;
    }
    const dayName = WEEKDAY_NAMES[getVenueDay(utcOffsetMinutes, now)];
    const named = descriptions.findIndex((description) => splitWeekdayDescription(description).day === dayName);
    if (named !== -1) {
        return named;
    }
    const positional = getVenueWeekdayIndex(utcOffsetMinutes, now);
    return positional < descriptions.length ? positional : null;
}

/**
 * Today's hours as the API phrased them ("Open 24 hours", "6:00 PM – 2:00 AM", split ranges…).
 * Open/closed state is not derived from this text; it comes from the API's `openNow`.
 */
export function getTodayHoursText(
    hours: OpeningHours | null | undefined,
    utcOffsetMinutes: number | null | undefined,
    now: Date
): string {
    const index = getTodayDescriptionIndex(hours, utcOffsetMinutes, now);
    const description = index === null ? undefined : hours?.weekdayDescriptions[index];
    if (!description) {
        return INFO_MESSAGES.HOURS_NOT_AVAILABLE;
    }
    return splitWeekdayDescription(description).hours;
}

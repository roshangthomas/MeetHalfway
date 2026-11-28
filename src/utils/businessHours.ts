import { INFO_MESSAGES } from '../constants/messages';
import { OpeningHours } from '../types';

const MINUTE_MS = 60 * 1000;
const DAYS_PER_WEEK = 7;

/**
 * Index into Monday-first `weekdayDescriptions` for the venue's current day. Uses the venue's
 * UTC offset so "today" is the venue's today; falls back to the device's day when unknown.
 */
export function getVenueWeekdayIndex(utcOffsetMinutes: number | null | undefined, now: Date): number {
    const sundayFirstDay =
        utcOffsetMinutes === null || utcOffsetMinutes === undefined
            ? now.getDay()
            : new Date(now.getTime() + utcOffsetMinutes * MINUTE_MS).getUTCDay();
    return (sundayFirstDay + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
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
 * Today's hours as the API phrased them ("Open 24 hours", "6:00 PM – 2:00 AM", split ranges…).
 * Open/closed state is not derived from this text; it comes from the API's `openNow`.
 */
export function getTodayHoursText(
    hours: OpeningHours | null | undefined,
    utcOffsetMinutes: number | null | undefined,
    now: Date
): string {
    const description = hours?.weekdayDescriptions[getVenueWeekdayIndex(utcOffsetMinutes, now)];
    if (!description) {
        return INFO_MESSAGES.HOURS_NOT_AVAILABLE;
    }
    return splitWeekdayDescription(description).hours;
}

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

// Legacy helpers below are removed once the screens read `isOpenNow` / `openingHours`.

export function convertTimeToMinutes(timeStr: string): number {
    const cleanTimeStr = timeStr.trim().toUpperCase();
    const [hourMin, period] = cleanTimeStr.split(/\s+/);
    const [hours, minutes] = hourMin.split(':').map(Number);

    let totalHours = hours;
    if (period === 'PM' && hours < 12) {
        totalHours += 12;
    } else if (period === 'AM' && hours === 12) {
        totalHours = 0;
    }

    return totalHours * 60 + minutes;
}

export function getGoogleDayIndex(jsDayOfWeek: number): number {
    return jsDayOfWeek === 0 ? 6 : jsDayOfWeek - 1;
}

export function parseBusinessHours(hoursString: string): {
    day: string;
    openTime: string;
    closeTime: string;
} | null {
    if (!hoursString || hoursString.includes('Closed')) {
        return null;
    }

    const colonIndex = hoursString.indexOf(':');
    if (colonIndex === -1) return null;

    const day = hoursString.substring(0, colonIndex).trim();
    const hoursMatch = hoursString.match(/(\d+:\d+\s*(?:AM|PM))\s*–\s*(\d+:\d+\s*(?:AM|PM))/i);

    if (!hoursMatch) return null;

    return {
        day,
        openTime: hoursMatch[1],
        closeTime: hoursMatch[2],
    };
}

export function isBusinessOpen(businessHours: string[] | undefined): boolean | null {
    if (!businessHours || businessHours.length === 0) {
        return null;
    }

    const now = new Date();
    const dayOfWeek = now.getDay();
    const googleDayIndex = getGoogleDayIndex(dayOfWeek);

    const todayHours = businessHours[googleDayIndex];
    if (!todayHours || todayHours.includes('Closed')) {
        return false;
    }

    const parsed = parseBusinessHours(todayHours);
    if (!parsed) return null;

    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const openMinutes = convertTimeToMinutes(parsed.openTime);
    const closeMinutes = convertTimeToMinutes(parsed.closeTime);

    return currentMinutes >= openMinutes && currentMinutes <= closeMinutes;
}

export function getTodayHours(businessHours: string[] | undefined): string {
    if (!businessHours || businessHours.length === 0) {
        return 'Hours not available';
    }

    const dayOfWeek = new Date().getDay();
    const googleDayIndex = getGoogleDayIndex(dayOfWeek);

    const todayHours = businessHours[googleDayIndex];
    if (!todayHours) return 'Hours not available';

    const colonIndex = todayHours.indexOf(':');
    if (colonIndex !== -1) {
        return todayHours.substring(colonIndex + 1).trim();
    }

    return todayHours;
}

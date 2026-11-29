import { INFO_MESSAGES } from '../../constants';
import {
    getTodayDescriptionIndex,
    getTodayHoursText,
    getVenueWeekdayIndex,
    splitWeekdayDescription,
} from '../businessHours';

// Places API (New) separates times with narrow no-break / thin spaces.
const NNBSP = ' ';
const THIN = ' ';

const WEEK = {
    weekdayDescriptions: [
        `Monday: 11:00${NNBSP}AM${THIN}–${THIN}10:00${NNBSP}PM`,
        'Tuesday: 11:00 AM – 2:00 PM, 5:00 – 10:00 PM',
        'Wednesday: Open 24 hours',
        'Thursday: 11:00 AM – 10:00 PM',
        'Friday: 6:00 PM – 2:00 AM',
        'Saturday: 12:00 – 11:00 PM',
        'Sunday: Closed',
    ],
};

// Google warns the list order depends on locale; some locales start the week on Sunday.
const SUNDAY_FIRST = {
    weekdayDescriptions: [
        'Sunday: Closed',
        'Monday: 9:00 AM – 5:00 PM',
        'Tuesday: 10:00 AM – 6:00 PM',
        'Wednesday: 11:00 AM – 7:00 PM',
        'Thursday: 12:00 – 8:00 PM',
        'Friday: 1:00 – 9:00 PM',
        'Saturday: 2:00 – 10:00 PM',
    ],
};

// Day names the app does not recognise: position is the only signal left.
const UNNAMED_WEEK = {
    weekdayDescriptions: ['lunes: A', 'martes: B', 'miércoles: C', 'jueves: D', 'viernes: E', 'sábado: F', 'domingo: G'],
};

const MONDAY_NOON_UTC = new Date(Date.UTC(2026, 10, 30, 12, 0));
const SUNDAY_NOON_UTC = new Date(Date.UTC(2026, 10, 29, 12, 0));
// 2026-12-01 04:00 UTC: Monday 20:00 at UTC-8, Tuesday 13:00 at UTC+9.
const TUESDAY_4AM_UTC = new Date(Date.UTC(2026, 11, 1, 4, 0));

describe('getVenueWeekdayIndex', () => {
    it('should index Monday as 0', () => {
        expect(getVenueWeekdayIndex(0, MONDAY_NOON_UTC)).toBe(0);
    });

    it('should index Sunday as 6', () => {
        expect(getVenueWeekdayIndex(0, SUNDAY_NOON_UTC)).toBe(6);
    });

    it("should use the venue's day when the venue is ahead of the device", () => {
        expect(getVenueWeekdayIndex(9 * 60, TUESDAY_4AM_UTC)).toBe(1);
    });

    it("should use the venue's day when the venue is behind UTC", () => {
        expect(getVenueWeekdayIndex(-8 * 60, TUESDAY_4AM_UTC)).toBe(0);
    });

    it("should fall back to the device's day when the offset is unknown", () => {
        const localMondayNoon = new Date(2026, 10, 30, 12, 0);
        expect(getVenueWeekdayIndex(null, localMondayNoon)).toBe(0);
    });
});

describe('getTodayHoursText', () => {
    it("should return today's hours without the day name", () => {
        expect(getTodayHoursText(WEEK, 0, MONDAY_NOON_UTC)).toBe(`11:00${NNBSP}AM${THIN}–${THIN}10:00${NNBSP}PM`);
    });

    it('should pick the venue-local day for a venue at UTC+9 while the device is at UTC-8', () => {
        expect(getTodayHoursText(WEEK, 9 * 60, TUESDAY_4AM_UTC)).toBe('11:00 AM – 2:00 PM, 5:00 – 10:00 PM');
    });

    it.each([
        [2, 'Open 24 hours'],
        [4, '6:00 PM – 2:00 AM'],
        [6, 'Closed'],
    ])('should return the API text verbatim for day index %d', (dayOffset, expected) => {
        const now = new Date(MONDAY_NOON_UTC.getTime() + dayOffset * 24 * 60 * 60 * 1000);
        expect(getTodayHoursText(WEEK, 0, now)).toBe(expected);
    });

    it("should return the venue-local day's hours from a Sunday-first list", () => {
        expect(getTodayHoursText(SUNDAY_FIRST, 9 * 60, TUESDAY_4AM_UTC)).toBe('10:00 AM – 6:00 PM');
    });

    it.each([[null], [undefined], [{ weekdayDescriptions: [] }]])(
        'should return the hours-unavailable message for %p',
        (hours) => {
            expect(getTodayHoursText(hours, 0, MONDAY_NOON_UTC)).toBe(INFO_MESSAGES.HOURS_NOT_AVAILABLE);
        }
    );

    it('should return the hours-unavailable message when today has no entry', () => {
        expect(getTodayHoursText({ weekdayDescriptions: ['Monday: Closed'] }, 0, SUNDAY_NOON_UTC)).toBe(
            INFO_MESSAGES.HOURS_NOT_AVAILABLE
        );
    });
});

describe('getTodayDescriptionIndex', () => {
    it('should pick the entry named after the venue-local day in a Sunday-first list', () => {
        expect(getTodayDescriptionIndex(SUNDAY_FIRST, 9 * 60, TUESDAY_4AM_UTC)).toBe(2);
    });

    it('should fall back to the Monday-first position when no entry names the day', () => {
        expect(getTodayDescriptionIndex(UNNAMED_WEEK, 9 * 60, TUESDAY_4AM_UTC)).toBe(1);
    });

    it('should return null when there are no hours', () => {
        expect(getTodayDescriptionIndex(null, 0, MONDAY_NOON_UTC)).toBeNull();
    });
});

describe('splitWeekdayDescription', () => {
    it('should split the day name from the hours at the first colon', () => {
        expect(splitWeekdayDescription('Friday: 6:00 PM – 2:00 AM')).toEqual({ day: 'Friday', hours: '6:00 PM – 2:00 AM' });
    });

    it('should return the whole text as hours when there is no day prefix', () => {
        expect(splitWeekdayDescription('Open 24 hours')).toEqual({ day: '', hours: 'Open 24 hours' });
    });
});

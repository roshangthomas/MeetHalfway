import { formatDistance, localeUsesMiles } from '../distance';

describe('localeUsesMiles', () => {
    it.each(['en-US', 'en_GB', 'es-US', 'en-Latn-US', 'my-MM'])('should use miles for %s', (locale) => {
        expect(localeUsesMiles(locale)).toBe(true);
    });

    it.each(['en-AU', 'fr-FR', 'de', 'en', 'zh-Hant-TW'])('should use kilometres for %s', (locale) => {
        expect(localeUsesMiles(locale)).toBe(false);
    });
});

describe('formatDistance', () => {
    describe('in miles', () => {
        it('should keep one decimal under 10 miles', () => {
            expect(formatDistance(3862, true)).toEqual({ text: '2.4 mi', spoken: '2.4 miles away' });
        });

        it('should round to whole miles from 10 miles', () => {
            expect(formatDistance(22_530, true).text).toBe('14 mi');
        });

        it('should not show 10.0 mi for a distance that rounds up to 10', () => {
            expect(formatDistance(16_060, true).text).toBe('10 mi');
        });

        it('should show 0.1 mi for anything closer', () => {
            expect(formatDistance(20, true).text).toBe('0.1 mi');
        });
    });

    describe('in metres and kilometres', () => {
        it('should show metres under 1 km, to the nearest 10', () => {
            expect(formatDistance(347, false)).toEqual({ text: '350 m', spoken: '350 metres away' });
        });

        it('should switch to kilometres when the metres round to 1000', () => {
            expect(formatDistance(996, false).text).toBe('1.0 km');
        });

        it('should keep one decimal under 10 km and whole numbers from it', () => {
            expect(formatDistance(2350, false)).toEqual({ text: '2.4 km', spoken: '2.4 kilometres away' });
            expect(formatDistance(12_400, false).text).toBe('12 km');
        });

        it('should show 10 m for anything closer', () => {
            expect(formatDistance(2, false).text).toBe('10 m');
        });
    });
});

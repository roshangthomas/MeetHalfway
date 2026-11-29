import type { ParticipantTravel, Restaurant } from '../../types';
import {
    countActiveFilters,
    DEFAULT_RESULT_FILTERS,
    filtersChipLabel,
    placesCountTitle,
    restaurantMeta,
    resultRowAccessibilityLabel,
    saveButtonLabel,
} from '../resultsView';

const leg = (minutes: number | null): ParticipantTravel => ({
    minutes,
    durationText: minutes === null ? null : `${minutes} mins`,
    distanceMeters: null,
    distanceText: null,
});

const restaurant = (overrides: Partial<Restaurant> = {}): Restaurant => ({
    id: 'craft-bar',
    name: 'The Craft Bar',
    latitude: 37.78,
    longitude: -122.34,
    address: '1 Main St, San Francisco',
    rating: 4.6,
    totalRatings: 234,
    priceLevel: 3,
    types: ['bar', 'point_of_interest'],
    photoUrls: [],
    isOpenNow: true,
    travel: [leg(14), leg(16)],
    maxTimeDifference: 2,
    averageTravelTime: 15,
    score: 1,
    ...overrides,
});

describe('placesCountTitle', () => {
    it('should count the places in the middle', () => {
        expect(placesCountTitle(20)).toBe('20 places in the middle');
    });

    it('should use the singular for one place', () => {
        expect(placesCountTitle(1)).toBe('1 place in the middle');
    });
});

describe('countActiveFilters', () => {
    it('should count nothing for the default filters', () => {
        expect(countActiveFilters(DEFAULT_RESULT_FILTERS)).toBe(0);
    });

    it('should count each filter that narrows the list', () => {
        expect(countActiveFilters({ minRating: 4, minReviews: 0, maxPrice: 4 })).toBe(1);
        expect(countActiveFilters({ minRating: 4, minReviews: 50, maxPrice: 2 })).toBe(3);
    });
});

describe('filtersChipLabel', () => {
    it('should read "Filters" when none are active', () => {
        expect(filtersChipLabel(0)).toBe('Filters');
    });

    it('should show how many filters are active', () => {
        expect(filtersChipLabel(2)).toBe('Filters (2)');
    });
});

describe('restaurantMeta', () => {
    it('should give the rating and the review count, price and type line', () => {
        expect(restaurantMeta(restaurant())).toEqual({ ratingText: '4.6', detailsText: '(234) · $$$ · Bar' });
    });

    it('should group thousands in the review count', () => {
        expect(restaurantMeta(restaurant({ totalRatings: 12345 })).detailsText).toBe('(12,345) · $$$ · Bar');
    });

    it('should leave out what is unknown', () => {
        expect(restaurantMeta(restaurant({ rating: null, totalRatings: null, priceLevel: null, types: [] }))).toEqual({
            ratingText: null,
            detailsText: '',
        });
        expect(restaurantMeta(restaurant({ totalRatings: null })).detailsText).toBe('$$$ · Bar');
    });

    it('should show free places as free', () => {
        expect(restaurantMeta(restaurant({ priceLevel: 0, types: [] })).detailsText).toBe('(234) · Free');
    });
});

describe('resultRowAccessibilityLabel', () => {
    it('should read rank, name, rating, price, type and the travel split', () => {
        expect(resultRowAccessibilityLabel(restaurant(), 1)).toBe(
            '1. The Craft Bar. Rated 4.6, 234 reviews. Price level 3 of 4. Bar. You, 14 minutes. Them, 16 minutes. 2 minutes apart',
        );
    });

    it('should skip unknown details and say when a travel time is unknown', () => {
        expect(
            resultRowAccessibilityLabel(
                restaurant({ rating: null, totalRatings: null, priceLevel: null, types: [], travel: [leg(14), leg(null)] }),
                3,
            ),
        ).toBe('3. The Craft Bar. You, 14 minutes. Them, travel time unknown');
    });

    it('should read free places as free', () => {
        expect(resultRowAccessibilityLabel(restaurant({ priceLevel: 0, types: [], rating: null }), 2)).toBe(
            '2. The Craft Bar. 234 reviews. Free. You, 14 minutes. Them, 16 minutes. 2 minutes apart',
        );
    });
});

describe('saveButtonLabel', () => {
    it('should name the place being saved', () => {
        expect(saveButtonLabel('The Craft Bar')).toBe('Save The Craft Bar');
    });
});

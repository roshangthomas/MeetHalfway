import { Restaurant, SortOption } from '../../types';
import { filterRestaurants, sortRestaurants } from '../sortRestaurants';

const venue = (id: string, overrides: Partial<Restaurant> = {}): Restaurant => ({
    id,
    name: id,
    latitude: 0,
    longitude: 0,
    address: null,
    rating: 4,
    totalRatings: 100,
    priceLevel: 2,
    types: [],
    photoUrls: [],
    isOpenNow: null,
    travel: [],
    maxTimeDifference: 5,
    averageTravelTime: 20,
    score: 50,
    ...overrides,
});

const userDistance = (meters: number | null) => [
    { minutes: meters === null ? null : 10, durationText: null, distanceMeters: meters, distanceText: null },
    { minutes: 10, durationText: null, distanceMeters: 1000, distanceText: null },
];

const ids = (restaurants: Restaurant[]) => restaurants.map((r) => r.id);

describe('sortRestaurants', () => {
    it('should order by ranking score for recommended', () => {
        const list = [venue('low', { score: 10 }), venue('high', { score: 90 }), venue('mid', { score: 50 })];
        expect(ids(sortRestaurants(list, 'recommended'))).toEqual(['high', 'mid', 'low']);
    });

    it("should order by the user's distance in meters with unknown distances last", () => {
        // As text these would be "1.2 km", "800 m" and unknown: units no longer matter.
        const list = [
            venue('far', { travel: userDistance(1200) }),
            venue('unknown', { travel: userDistance(null) }),
            venue('near', { travel: userDistance(800) }),
            venue('none', { travel: [] }),
        ];
        expect(ids(sortRestaurants(list, 'distance'))).toEqual(['near', 'far', 'unknown', 'none']);
    });

    it('should order by rating, highest first, with unrated venues last', () => {
        const list = [venue('unrated', { rating: null }), venue('ok', { rating: 3.9 }), venue('great', { rating: 4.8 })];
        expect(ids(sortRestaurants(list, 'rating'))).toEqual(['great', 'ok', 'unrated']);
    });

    it('should order by price, cheapest first, with free first and unknown prices last', () => {
        const list = [
            venue('unknown', { priceLevel: null }),
            venue('pricey', { priceLevel: 3 }),
            venue('free', { priceLevel: 0 }),
            venue('cheap', { priceLevel: 1 }),
        ];
        expect(ids(sortRestaurants(list, 'price'))).toEqual(['free', 'cheap', 'pricey', 'unknown']);
    });

    it('should order by travel time difference with unknown fairness last', () => {
        const list = [
            venue('unknown', { maxTimeDifference: null }),
            venue('uneven', { maxTimeDifference: 25 }),
            venue('even', { maxTimeDifference: 0 }),
        ];
        expect(ids(sortRestaurants(list, 'travelTimeDiff'))).toEqual(['even', 'uneven', 'unknown']);
    });

    it('should never compare with NaN, whatever is missing', () => {
        const options: SortOption[] = ['recommended', 'distance', 'rating', 'price', 'travelTimeDiff'];
        const list = [
            venue('a', { rating: null, priceLevel: null, maxTimeDifference: null, travel: [] }),
            venue('b'),
            venue('c', { travel: userDistance(null) }),
        ];
        for (const option of options) {
            const sorted = sortRestaurants(list, option);
            expect(sorted).toHaveLength(3);
            expect(new Set(ids(sorted))).toEqual(new Set(['a', 'b', 'c']));
        }
        expect(ids(sortRestaurants([list[0], list[1]], 'rating'))).toEqual(['b', 'a']);
        expect(ids(sortRestaurants([list[1], list[0]], 'rating'))).toEqual(['b', 'a']);
    });

    it('should not modify the input list', () => {
        const list = [venue('low', { score: 1 }), venue('high', { score: 2 })];
        sortRestaurants(list, 'recommended');
        expect(ids(list)).toEqual(['low', 'high']);
    });
});

describe('filterRestaurants', () => {
    const noFilters = { minRating: 0, minReviews: 0, maxPrice: 4 };

    it('should keep everything when no filter is active', () => {
        const list = [venue('a', { rating: null, totalRatings: null, priceLevel: null }), venue('b')];
        expect(ids(filterRestaurants(list, noFilters))).toEqual(['a', 'b']);
    });

    it('should drop venues below the minimum rating, including unrated ones', () => {
        const list = [venue('unrated', { rating: null }), venue('low', { rating: 3.5 }), venue('high', { rating: 4.5 })];
        expect(ids(filterRestaurants(list, { ...noFilters, minRating: 4 }))).toEqual(['high']);
    });

    it('should drop venues with too few reviews', () => {
        const list = [venue('none', { totalRatings: null }), venue('few', { totalRatings: 5 }), venue('many', { totalRatings: 500 })];
        expect(ids(filterRestaurants(list, { ...noFilters, minReviews: 50 }))).toEqual(['many']);
    });

    it('should drop venues above the maximum price but keep unknown and free ones', () => {
        const list = [
            venue('unknown', { priceLevel: null }),
            venue('free', { priceLevel: 0 }),
            venue('cheap', { priceLevel: 2 }),
            venue('pricey', { priceLevel: 3 }),
        ];
        expect(ids(filterRestaurants(list, { ...noFilters, maxPrice: 2 }))).toEqual(['unknown', 'free', 'cheap']);
    });
});

import { placesClient } from '../../api/client';
import { validated } from '../__testUtils__/googleClientMock';
import { searchNearbyPlaces } from '../placesSearch';

jest.mock('../../api/client', () => ({
    ...jest.requireActual<typeof import('../../api/client')>('../../api/client'),
    placesClient: { get: jest.fn(), post: jest.fn(), clearCache: jest.fn() },
}));

const mockPost = jest.mocked(placesClient.post);
const respond = (data: unknown) => mockPost.mockImplementation(async (_path, _body, guard) => validated(data, guard));

const CENTER = { latitude: 37.8, longitude: -122.27 };

const place = (overrides: Record<string, unknown> = {}) => ({
    id: 'p1',
    displayName: { text: 'Blue Bottle' },
    formattedAddress: '300 Webster St, Oakland, CA 94607, USA',
    shortFormattedAddress: '300 Webster St, Oakland',
    location: { latitude: 37.79, longitude: -122.28 },
    rating: 4.5,
    userRatingCount: 1200,
    priceLevel: 'PRICE_LEVEL_MODERATE',
    photos: [{ name: 'places/p1/photos/a' }, { name: 'places/p1/photos/b' }],
    types: ['cafe', 'food'],
    businessStatus: 'OPERATIONAL',
    currentOpeningHours: { openNow: true },
    ...overrides,
});

const search = (overrides: Partial<Parameters<typeof searchNearbyPlaces>[0]> = {}) =>
    searchNearbyPlaces({ center: CENTER, radiusMeters: 1500, categories: ['restaurant', 'cafe'], ...overrides });

beforeEach(() => {
    jest.clearAllMocks();
});

describe('searchNearbyPlaces', () => {
    it('should send every category in one request restricted to the circle', async () => {
        respond({ places: [] });
        await search();

        expect(mockPost).toHaveBeenCalledTimes(1);
        const [path, body] = mockPost.mock.calls[0];
        expect(path).toBe('/places:searchNearby');
        expect(body).toEqual({
            includedTypes: ['restaurant', 'cafe'],
            maxResultCount: 20,
            locationRestriction: { circle: { center: CENTER, radius: 1500 } },
        });
    });

    it('should request exactly the fields the app renders', async () => {
        respond({ places: [] });
        await search();
        const fields = mockPost.mock.calls[0][3].fieldMask.split(',');
        expect(fields.sort()).toEqual(
            [
                'places.id',
                'places.displayName',
                'places.formattedAddress',
                'places.shortFormattedAddress',
                'places.location',
                'places.rating',
                'places.userRatingCount',
                'places.priceLevel',
                'places.photos',
                'places.types',
                'places.businessStatus',
                'places.currentOpeningHours.openNow',
            ].sort()
        );
    });

    it('should clamp the radius to the API maximum of 50 km', async () => {
        respond({ places: [] });
        await search({ radiusMeters: 80000 });
        expect(mockPost.mock.calls[0][1]).toMatchObject({ locationRestriction: { circle: { radius: 50000 } } });
    });

    it('should map a place to a summary', async () => {
        respond({ places: [place()] });
        await expect(search()).resolves.toEqual([
            {
                id: 'p1',
                name: 'Blue Bottle',
                latitude: 37.79,
                longitude: -122.28,
                address: '300 Webster St, Oakland',
                rating: 4.5,
                totalRatings: 1200,
                priceLevel: 2,
                types: ['cafe', 'food'],
                photoUrls: [expect.stringContaining('/places/p1/photos/a/media'), expect.stringContaining('/places/p1/photos/b/media')],
                isOpenNow: true,
            },
        ]);
    });

    it('should keep price level 0 for free places', async () => {
        respond({ places: [place({ priceLevel: 'PRICE_LEVEL_FREE' })] });
        const [summary] = await search();
        expect(summary.priceLevel).toBe(0);
    });

    it('should use null for missing rating, price, address and open state', async () => {
        respond({
            places: [
                place({
                    rating: undefined,
                    userRatingCount: undefined,
                    priceLevel: undefined,
                    formattedAddress: undefined,
                    shortFormattedAddress: undefined,
                    currentOpeningHours: undefined,
                    photos: undefined,
                    types: undefined,
                }),
            ],
        });
        const [summary] = await search();
        expect(summary).toMatchObject({
            rating: null,
            totalRatings: null,
            priceLevel: null,
            address: null,
            isOpenNow: null,
            photoUrls: [],
            types: [],
        });
    });

    it('should fall back to the full address when there is no short address', async () => {
        respond({ places: [place({ shortFormattedAddress: undefined })] });
        const [summary] = await search();
        expect(summary.address).toBe('300 Webster St, Oakland, CA 94607, USA');
    });

    it('should keep at most three photos per place', async () => {
        const photos = ['a', 'b', 'c', 'd', 'e'].map((ref) => ({ name: `places/p1/photos/${ref}` }));
        respond({ places: [place({ photos })] });
        const [summary] = await search();
        expect(summary.photoUrls).toHaveLength(3);
    });

    it('should exclude temporarily and permanently closed businesses', async () => {
        respond({
            places: [
                place({ id: 'open' }),
                place({ id: 'temp', businessStatus: 'CLOSED_TEMPORARILY' }),
                place({ id: 'gone', businessStatus: 'CLOSED_PERMANENTLY' }),
                place({ id: 'unknown', businessStatus: undefined }),
            ],
        });
        const ids = (await search()).map((summary) => summary.id);
        expect(ids).toEqual(['open', 'unknown']);
    });

    it('should skip places without a name or location', async () => {
        respond({
            places: [place({ id: 'a', displayName: undefined }), place({ id: 'b', location: undefined }), place({ id: 'c' })],
        });
        const ids = (await search()).map((summary) => summary.id);
        expect(ids).toEqual(['c']);
    });

    it('should treat a response without places as an empty result', async () => {
        respond({});
        await expect(search()).resolves.toEqual([]);
    });

    it('should reject a malformed response with a server error', async () => {
        respond({ places: [{ id: 'p1', rating: 'five stars' }] });
        await expect(search()).rejects.toMatchObject({ code: 'SERVER' });
    });

    it('should pass the abort signal to the client', async () => {
        respond({ places: [] });
        const controller = new AbortController();
        await search({ signal: controller.signal });
        expect(mockPost.mock.calls[0][3].signal).toBe(controller.signal);
    });
});

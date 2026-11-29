import { googleMapsClient, QueryParams } from '../../api/client';
import { createAppError } from '../../api/apiErrors';
import { Location } from '../../types';
import { validated } from '../__testUtils__/googleClientMock';
import { destinationsPerRequest, getBatchTravelInfo, VenueLocation } from '../distanceMatrix';

jest.mock('../../api/client', () => ({
    ...jest.requireActual<typeof import('../../api/client')>('../../api/client'),
    googleMapsClient: { get: jest.fn(), clearCache: jest.fn() },
}));

const mockGet = jest.mocked(googleMapsClient.get);

const origin = (i: number): Location => ({ latitude: 37 + i / 100, longitude: -122 });
const venue = (i: number): VenueLocation => ({ id: `v${i}`, latitude: 38 + i / 1000, longitude: -121 });
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const okElement = (minutes: number, meters: number) => ({
    status: 'OK',
    duration: { value: minutes * 60, text: `${minutes} mins` },
    distance: { value: meters, text: `${meters / 1000} km` },
});

/** A Distance Matrix response where origin o → destination d takes (o + 1) * 10 + d minutes. */
const matrixFor = (params: QueryParams) => {
    const originCount = String(params.origins).split('|').length;
    const destinationCount = String(params.destinations).split('|').length;
    return {
        status: 'OK',
        rows: range(originCount).map((o) => ({
            elements: range(destinationCount).map((d) => okElement((o + 1) * 10 + d, 1000 * (d + 1))),
        })),
    };
};

const respondWithMatrix = () =>
    mockGet.mockImplementation(async (_endpoint, params, guard) => validated(matrixFor(params), guard));

const destinationCount = (callIndex: number) =>
    String(mockGet.mock.calls[callIndex][1].destinations).split('|').length;

beforeEach(() => {
    jest.clearAllMocks();
});

describe('destinationsPerRequest', () => {
    it.each([
        [1, 25],
        [2, 25],
        [4, 25],
        [5, 20],
        [7, 14],
        [25, 4],
    ])('should allow %d origins %d destinations per request', (origins, expected) => {
        expect(destinationsPerRequest(origins)).toBe(expected);
    });
});

describe('getBatchTravelInfo', () => {
    it('should split 4 origins × 30 venues into 2 requests of at most 100 elements', async () => {
        respondWithMatrix();
        await getBatchTravelInfo(range(4).map(origin), range(30).map(venue), 'driving');

        expect(mockGet).toHaveBeenCalledTimes(2);
        expect(4 * destinationCount(0)).toBeLessThanOrEqual(100);
        expect(4 * destinationCount(1)).toBeLessThanOrEqual(100);
        expect(destinationCount(0) + destinationCount(1)).toBe(30);
    });

    it('should send the travel mode and pipe-separated coordinates', async () => {
        respondWithMatrix();
        await getBatchTravelInfo([origin(0), origin(1)], [venue(0)], 'transit');
        expect(mockGet.mock.calls[0][0]).toBe('/distancematrix/json');
        expect(mockGet.mock.calls[0][1]).toEqual({
            origins: '37,-122|37.01,-122',
            destinations: '38,-121',
            mode: 'transit',
        });
    });

    it('should return travel per venue in venue order with one entry per origin', async () => {
        respondWithMatrix();
        const result = await getBatchTravelInfo([origin(0), origin(1)], [venue(0), venue(1)], 'driving');
        expect(result).toEqual([
            [
                { minutes: 10, durationText: '10 mins', distanceMeters: 1000, distanceText: '1 km' },
                { minutes: 20, durationText: '20 mins', distanceMeters: 1000, distanceText: '1 km' },
            ],
            [
                { minutes: 11, durationText: '11 mins', distanceMeters: 2000, distanceText: '2 km' },
                { minutes: 21, durationText: '21 mins', distanceMeters: 2000, distanceText: '2 km' },
            ],
        ]);
    });

    it('should return nulls for an element without a route', async () => {
        mockGet.mockImplementation(async (_e, _p, guard) =>
            validated({ status: 'OK', rows: [{ elements: [okElement(5, 500)] }, { elements: [{ status: 'ZERO_RESULTS' }] }] }, guard)
        );
        const [travel] = await getBatchTravelInfo([origin(0), origin(1)], [venue(0)], 'walking');
        expect(travel[0].minutes).toBe(5);
        expect(travel[1]).toEqual({ minutes: null, durationText: null, distanceMeters: null, distanceText: null });
    });

    it('should return nulls (never 9999) for every venue in a failed batch', async () => {
        mockGet
            .mockImplementationOnce(async () => {
                throw createAppError('NETWORK');
            })
            .mockImplementation(async (_e, params, guard) => validated(matrixFor(params), guard));

        const result = await getBatchTravelInfo(range(4).map(origin), range(30).map(venue), 'driving');

        expect(result).toHaveLength(30);
        expect(result.slice(0, 25).flat().every((t) => t.minutes === null && t.distanceMeters === null)).toBe(true);
        expect(result.slice(25).flat().every((t) => typeof t.minutes === 'number')).toBe(true);
    });

    it.each([['NETWORK'], ['TIMEOUT'], ['SERVER'], ['INVALID_REQUEST']] as const)(
        'should reject with the %s error when every batch fails',
        async (code) => {
            mockGet.mockRejectedValue(createAppError(code));
            await expect(getBatchTravelInfo(range(4).map(origin), range(30).map(venue), 'driving')).rejects.toMatchObject({
                code,
            });
            expect(mockGet).toHaveBeenCalledTimes(2);
        }
    );

    it.each([['API_KEY_INVALID'], ['QUOTA_EXCEEDED'], ['CANCELLED']] as const)(
        'should rethrow a %s failure instead of degrading',
        async (code) => {
            mockGet.mockRejectedValue(createAppError(code));
            await expect(getBatchTravelInfo([origin(0)], [venue(0)], 'driving')).rejects.toMatchObject({ code });
        }
    );

    it('should report progress as venues complete, ending at the total', async () => {
        respondWithMatrix();
        const onProgress = jest.fn();
        await getBatchTravelInfo(range(4).map(origin), range(30).map(venue), 'driving', { onProgress });
        expect(onProgress).toHaveBeenCalledTimes(2);
        expect(onProgress).toHaveBeenLastCalledWith(30, 30);
    });

    it('should pass the abort signal to every request', async () => {
        respondWithMatrix();
        const controller = new AbortController();
        await getBatchTravelInfo([origin(0)], range(30).map(venue), 'driving', { signal: controller.signal });
        expect(mockGet.mock.calls.every((call) => call[3]?.signal === controller.signal)).toBe(true);
    });

    it('should make no request when there are no venues', async () => {
        await expect(getBatchTravelInfo([origin(0)], [], 'driving')).resolves.toEqual([]);
        expect(mockGet).not.toHaveBeenCalled();
    });

    it('should reject more origins than the API accepts', async () => {
        await expect(getBatchTravelInfo(range(26).map(origin), [venue(0)], 'driving')).rejects.toMatchObject({
            code: 'INVALID_REQUEST',
        });
    });
});

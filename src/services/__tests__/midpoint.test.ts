import { googleMapsClient } from '../../api/client';
import { createAppError } from '../../api/apiErrors';
import { Location, ParticipantTravel, PlaceSummary } from '../../types';
import { validated } from '../__testUtils__/googleClientMock';
import { getBatchTravelInfo } from '../distanceMatrix';
import { calculateMidpoint, calculateRoadMidpoint, findPracticalMidpoint } from '../midpoint';
import { searchNearbyPlaces } from '../placesSearch';

jest.mock('../../api/client', () => ({
    ...jest.requireActual<typeof import('../../api/client')>('../../api/client'),
    googleMapsClient: { get: jest.fn(), clearCache: jest.fn() },
}));
jest.mock('../placesSearch');
jest.mock('../distanceMatrix');

const mockGet = jest.mocked(googleMapsClient.get);
const mockSearch = jest.mocked(searchNearbyPlaces);
const mockTravel = jest.mocked(getBatchTravelInfo);

const A = { latitude: 38.5, longitude: -120.2 };
const B = { latitude: 40.7, longitude: -120.95 };
const C = { latitude: 43.252, longitude: -126.453 };
const toLatLng = (p: Location) => ({ lat: p.latitude, lng: p.longitude });

const step = (from: Location, to: Location, seconds: number, meters: number, polyline?: string) => ({
    distance: { value: meters },
    duration: { value: seconds },
    start_location: toLatLng(from),
    end_location: toLatLng(to),
    ...(polyline ? { polyline: { points: polyline } } : {}),
});

const directions = (steps: ReturnType<typeof step>[], polyline?: string) => ({
    status: 'OK',
    routes: [
        {
            legs: [{ distance: { text: '', value: 0 }, duration: { text: '', value: 0 }, steps }],
            ...(polyline ? { overview_polyline: { points: polyline } } : {}),
        },
    ],
});

const respond = (data: unknown) => mockGet.mockImplementation(async (_e, _p, guard) => validated(data, guard));

beforeEach(() => {
    jest.clearAllMocks();
});

describe('calculateMidpoint', () => {
    it('should return the centroid', () => {
        expect(calculateMidpoint([{ latitude: 0, longitude: 0 }, { latitude: 3, longitude: 3 }, { latitude: 0, longitude: 3 }])).toEqual({
            latitude: 1,
            longitude: 2,
        });
    });
});

describe('calculateRoadMidpoint', () => {
    it('should request directions for the selected travel mode', async () => {
        respond(directions([step(A, C, 600, 1000)]));
        await calculateRoadMidpoint([A, C], 'walking');
        expect(mockGet.mock.calls[0][0]).toBe('/directions/json');
        expect(mockGet.mock.calls[0][1]).toMatchObject({ mode: 'walking' });
    });

    it('should place the midpoint at half the travel time, not half the distance', async () => {
        // A→B: 300 km of highway in 10 min; B→C: 60 km of streets in 10 min.
        respond(directions([step(A, B, 600, 300000), step(B, C, 600, 60000)]));
        const { midpoint } = await calculateRoadMidpoint([A, C], 'driving');

        expect(midpoint).toEqual(B);
        const distanceBased = { latitude: A.latitude + (B.latitude - A.latitude) * 0.6, longitude: A.longitude + (B.longitude - A.longitude) * 0.6 };
        expect(midpoint).not.toEqual(distanceBased);
    });

    it("should place the midpoint on a curved step's own path, not on the chord", async () => {
        // One 10-minute step A→C whose road bends through B (Google's documented polyline).
        respond(directions([step(A, C, 600, 1, '_p~iF~ps|U_ulLnnqC_mqNvxq`@')]));
        const { midpoint } = await calculateRoadMidpoint([A, C], 'driving');

        // Half the path length (~394 of ~789 km) lies 26.4% of the way along B→C.
        const t = (midpoint.latitude - B.latitude) / (C.latitude - B.latitude);
        expect(t).toBeGreaterThan(0);
        expect(t).toBeLessThan(1);
        expect(midpoint.longitude).toBeCloseTo(B.longitude + t * (C.longitude - B.longitude), 6);
        expect(midpoint.latitude).toBeCloseTo(41.374, 2);
        expect(midpoint.longitude).toBeCloseTo(-122.403, 2);
    });

    it('should interpolate on the straight line within the step when it has no polyline', async () => {
        respond(directions([step(A, B, 200, 1), step(B, C, 800, 1)]));
        const { midpoint, totalDurationMinutes } = await calculateRoadMidpoint([A, C], 'driving');
        expect(midpoint.latitude).toBeCloseTo(B.latitude + (C.latitude - B.latitude) * 0.375, 10);
        expect(midpoint.longitude).toBeCloseTo(B.longitude + (C.longitude - B.longitude) * 0.375, 10);
        expect(totalDurationMinutes).toBe(17);
    });

    // Halfway (500 s of 1000 s) is 37.5% along B→C.
    const MID_BC = {
        latitude: B.latitude + (C.latitude - B.latitude) * 0.375,
        longitude: B.longitude + (C.longitude - B.longitude) * 0.375,
    };

    it('should split the route polyline into one segment per participant ending at the midpoint', async () => {
        // Google's documented polyline decodes to A, B, C.
        respond(directions([step(A, B, 200, 1), step(B, C, 800, 1)], '_p~iF~ps|U_ulLnnqC_mqNvxq`@'));
        const { routeSegments } = await calculateRoadMidpoint([A, C], 'driving');
        expect(routeSegments).toEqual([
            [A, B, MID_BC],
            [C, MID_BC],
        ]);
    });

    it('should use straight segments when the route has no polyline', async () => {
        respond(directions([step(A, B, 200, 1), step(B, C, 800, 1)]));
        const { routeSegments } = await calculateRoadMidpoint([A, C], 'driving');
        expect(routeSegments).toEqual([
            [A, MID_BC],
            [C, MID_BC],
        ]);
    });

    it('should return the shared point without calling the API for identical endpoints', async () => {
        const { midpoint } = await calculateRoadMidpoint([A, { ...A }], 'driving');
        expect(midpoint).toEqual(A);
        expect(mockGet).not.toHaveBeenCalled();
    });

    it('should return a finite midpoint for a zero-length route', async () => {
        respond(directions([step(A, A, 0, 0)]));
        const { midpoint } = await calculateRoadMidpoint([A, { latitude: 38.50001, longitude: -120.2 }], 'driving');
        expect(Number.isFinite(midpoint.latitude) && Number.isFinite(midpoint.longitude)).toBe(true);
    });

    it('should fall back to the centroid when there is no route', async () => {
        respond({ status: 'ZERO_RESULTS', routes: [] });
        const result = await calculateRoadMidpoint([A, C], 'transit');
        expect(result.midpoint).toEqual(calculateMidpoint([A, C]));
        expect(result.totalDurationMinutes).toBeNull();
    });

    it('should fall back to the centroid on a transient failure', async () => {
        mockGet.mockRejectedValue(createAppError('SERVER'));
        await expect(calculateRoadMidpoint([A, C], 'driving')).resolves.toMatchObject({ midpoint: calculateMidpoint([A, C]) });
    });

    it.each([['API_KEY_INVALID'], ['CANCELLED']] as const)('should propagate a %s failure', async (code) => {
        mockGet.mockRejectedValue(createAppError(code));
        await expect(calculateRoadMidpoint([A, C], 'driving')).rejects.toMatchObject({ code });
    });

    it('should use the centroid and straight segments for three or more people without calling the API', async () => {
        const result = await calculateRoadMidpoint([A, B, C], 'driving');
        const centroid = calculateMidpoint([A, B, C]);
        expect(result).toEqual({
            midpoint: centroid,
            totalDurationMinutes: null,
            routeSegments: [[A, centroid], [B, centroid], [C, centroid]],
        });
        expect(mockGet).not.toHaveBeenCalled();
    });
});

describe('findPracticalMidpoint', () => {
    const START = { latitude: 40, longitude: -120 };
    const place = (id: string, latitude: number, rating: number | null = 4): PlaceSummary => ({
        id, name: id, latitude, longitude: -120, address: null, rating, totalRatings: null,
        priceLevel: null, types: [], photoUrls: [], isOpenNow: null,
    });
    const leg = (minutes: number | null): ParticipantTravel => ({ minutes, durationText: null, distanceMeters: null, distanceText: null });

    it("should search with the user's categories, widening the radius only while empty", async () => {
        mockSearch.mockResolvedValueOnce([]).mockResolvedValueOnce([place('a', 40.001)]);
        mockTravel.mockResolvedValue([[leg(10), leg(12)]]);

        await findPracticalMidpoint([A, C], START, 'driving', ['park', 'cafe']);

        expect(mockSearch).toHaveBeenCalledTimes(2);
        expect(mockSearch.mock.calls.map((call) => call[0].radiusMeters)).toEqual([500, 1500]);
        expect(mockSearch.mock.calls[0][0].categories).toEqual(['park', 'cafe']);
    });

    it('should pick the candidate with the best complete travel data; incomplete data never wins', async () => {
        mockSearch.mockResolvedValue([place('incomplete', 40.001, 5), place('uneven', 40.002), place('fair', 40.003)]);
        mockTravel.mockResolvedValue([[leg(null), leg(10)], [leg(5), leg(40)], [leg(20), leg(22)]]);

        await expect(findPracticalMidpoint([A, C], START, 'driving', ['cafe'])).resolves.toEqual({ latitude: 40.003, longitude: -120 });
    });

    it('should only measure travel to the nearest candidates', async () => {
        mockSearch.mockResolvedValue(Array.from({ length: 15 }, (_, i) => place(`p${i}`, 40 + (15 - i) / 1000)));
        mockTravel.mockImplementation(async (_o, venues) => venues.map(() => [leg(10), leg(10)]));

        await findPracticalMidpoint([A, C], START, 'driving', ['cafe']);

        const measured = mockTravel.mock.calls[0][1].map((venue) => venue.id);
        expect(measured).toHaveLength(10);
        expect(measured).toContain('p14');
        expect(measured).not.toContain('p0');
    });

    it('should return the start point when no candidate has complete data', async () => {
        mockSearch.mockResolvedValue([place('a', 40.001)]);
        mockTravel.mockResolvedValue([[leg(null), leg(null)]]);
        await expect(findPracticalMidpoint([A, C], START, 'driving', ['cafe'])).resolves.toEqual(START);
    });

    it('should return the start point when nothing is found at any radius', async () => {
        mockSearch.mockResolvedValue([]);
        await expect(findPracticalMidpoint([A, C], START, 'driving', ['cafe'])).resolves.toEqual(START);
        expect(mockSearch).toHaveBeenCalledTimes(9);
        expect(mockTravel).not.toHaveBeenCalled();
    });

    it('should return the start point on a transient failure but propagate fatal ones', async () => {
        mockSearch.mockRejectedValueOnce(createAppError('NETWORK'));
        await expect(findPracticalMidpoint([A, C], START, 'driving', ['cafe'])).resolves.toEqual(START);

        mockSearch.mockRejectedValueOnce(createAppError('QUOTA_EXCEEDED'));
        await expect(findPracticalMidpoint([A, C], START, 'driving', ['cafe'])).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });
    });
});

import { googleMapsClient, placesClient } from '../../api/client';
import { createAppError } from '../../api/apiErrors';
import { ERROR_MESSAGES } from '../../constants';
import { measureVenues, MeetingSearchInput, searchMeetingPlaces } from '../meetingSearch';
import { installFakeGoogle, RecordedCall } from '../__testUtils__/fakeGoogle';
import { calculateMidpoint } from '../midpoint';
import { ADDRESSES, createWorld, FAIR, NEAR_USER, ROAD_MIDPOINT, THEM, USER, venueAt } from '../__testUtils__/meetingWorld';

jest.mock('../../api/client', () => ({
    ...jest.requireActual<typeof import('../../api/client')>('../../api/client'),
    googleMapsClient: { get: jest.fn(), clearCache: jest.fn() },
    placesClient: { get: jest.fn(), post: jest.fn(), clearCache: jest.fn() },
}));

const other = (address: string, name = 'Them', placeId: string | null = null, sessionToken: string | null = null) => ({
    name,
    address,
    placeId,
    sessionToken,
});

const input = (overrides: Partial<MeetingSearchInput> = {}): MeetingSearchInput => ({
    user: { location: USER, address: 'Current Location' },
    others: [other('Berkeley')],
    travelMode: 'driving',
    categories: ['cafe'],
    ...overrides,
});

const nearbyCalls = (calls: RecordedCall[]) => calls.filter((call) => call.path === '/places:searchNearby');
const radiusOf = (payload: object): number | null => {
    const match = JSON.stringify(payload).match(/"radius":(\d+)/);
    return match ? Number(match[1]) : null;
};
const matrixDestinations = (call: RecordedCall) =>
    'destinations' in call.payload ? String(call.payload.destinations).split('|') : [];

beforeEach(() => {
    jest.clearAllMocks();
});

describe('searchMeetingPlaces', () => {
    it('should return venues ranked by score with the participants and search center', async () => {
        installFakeGoogle(createWorld());
        const result = await searchMeetingPlaces(input());

        if (result.kind !== 'results') throw new Error(`expected results, got ${result.kind}`);
        expect(result.restaurants.map((r) => r.id)[0]).toBe('fair');
        expect(result.restaurants[0]).toMatchObject({ maxTimeDifference: 0, averageTravelTime: 35 });
        expect(result.restaurants[0].travel.map((t) => t.minutes)).toEqual([35, 35]);
        expect(result.participants).toEqual([
            { name: 'You', address: 'Current Location', location: USER },
            { name: 'Them', address: 'Berkeley', placeId: null, location: THEM },
        ]);
    });

    it('should report the center the venues were actually searched around', async () => {
        const calls = installFakeGoogle(createWorld());
        const result = await searchMeetingPlaces(input());

        if (result.kind !== 'results') throw new Error(`expected results, got ${result.kind}`);
        expect(result.searchCenter).toEqual(ROAD_MIDPOINT);
        const lastNearby = nearbyCalls(calls).at(-1);
        expect(lastNearby?.payload).toMatchObject({ locationRestriction: { circle: { center: result.searchCenter } } });
    });

    it('should rank a venue with partial travel data below venues with complete data', async () => {
        installFakeGoogle(createWorld({ unreachableLatitudes: [FAIR.location.latitude] }));
        const result = await searchMeetingPlaces(input());

        if (result.kind !== 'results') throw new Error(`expected results, got ${result.kind}`);
        const last = result.restaurants[result.restaurants.length - 1];
        expect(last.id).toBe('fair');
        expect(last.maxTimeDifference).toBeNull();
    });

    it('should measure travel only to the 5 venues nearest the center and hand back the rest in order', async () => {
        const venues = Array.from({ length: 20 }, (_, i) => venueAt(`v${i}`, 37.835 + i / 10000));
        const calls = installFakeGoogle(createWorld({ venues: [...venues].reverse() }));
        const result = await searchMeetingPlaces(input());

        if (result.kind !== 'results') throw new Error(`expected results, got ${result.kind}`);
        const measured = calls.filter((c) => c.path === '/distancematrix/json').flatMap(matrixDestinations);
        const nearest = venues.slice(0, 5).map((v) => `${v.location.latitude},${v.location.longitude}`);
        expect([...measured].sort()).toEqual([...nearest].sort());
        expect(result.restaurants.map((r) => r.id).sort()).toEqual(venues.slice(0, 5).map((v) => v.id).sort());
        expect(result.moreVenues.map((v) => v.id)).toEqual(venues.slice(5).map((v) => v.id));
    });

    it.each([
        ['two people', [other('Berkeley')]],
        ['three people', [other('Berkeley', 'Them 1'), other('Emeryville', 'Them 2')]],
    ])('should search for venues and travel times only once for %s', async (_group, others) => {
        const calls = installFakeGoogle(createWorld());
        await searchMeetingPlaces(input({ others }));

        expect(nearbyCalls(calls)).toHaveLength(1);
        expect(calls.filter((c) => c.path === '/distancematrix/json')).toHaveLength(1);
    });

    it('should search around the centroid of three people', async () => {
        installFakeGoogle(createWorld());
        const result = await searchMeetingPlaces(input({ others: [other('Berkeley', 'Them 1'), other('Emeryville', 'Them 2')] }));

        if (result.kind !== 'results') throw new Error(`expected results, got ${result.kind}`);
        expect(result.searchCenter).toEqual(calculateMidpoint([USER, THEM, ADDRESSES.Emeryville]));
    });

    it('should search once around the centroid when no route is found between two people', async () => {
        const world = createWorld();
        const calls = installFakeGoogle({
            ...world,
            legacy: (endpoint, params) =>
                endpoint === '/directions/json' ? { status: 'ZERO_RESULTS', routes: [] } : world.legacy(endpoint, params),
        });
        const result = await searchMeetingPlaces(input());

        if (result.kind !== 'results') throw new Error(`expected results, got ${result.kind}`);
        expect(result.searchCenter).toEqual(calculateMidpoint([USER, THEM]));
        expect(nearbyCalls(calls)).toHaveLength(1);
    });

    it('should resolve a selected prediction with its session token', async () => {
        const calls = installFakeGoogle(createWorld());
        await searchMeetingPlaces(input({ others: [other('Emeryville, CA', 'Them', 'selected', 'tok-1')] }));
        expect(calls.find((c) => c.path === '/places/selected')?.payload).toEqual({ sessionToken: 'tok-1' });
    });

    it('should return the invalid-address message when "Them 2" cannot be geocoded', async () => {
        installFakeGoogle(createWorld());
        const result = await searchMeetingPlaces(input({ others: [other('Berkeley', 'Them 1'), other('Atlantis', 'Them 2')] }));
        expect(result).toEqual({ kind: 'error', message: ERROR_MESSAGES.PARTNER_LOCATION_INVALID });
    });

    it.each([
        ['REQUEST_DENIED', ERROR_MESSAGES.API_KEY_INVALID],
        ['OVER_QUERY_LIMIT', ERROR_MESSAGES.API_QUOTA_EXCEEDED],
    ])('should report a %s geocoding failure as an error, not as empty', async (status, message) => {
        const world = createWorld();
        installFakeGoogle({ ...world, legacy: (endpoint, params) => (endpoint === '/geocode/json' ? { status, results: [] } : world.legacy(endpoint, params)) });
        await expect(searchMeetingPlaces(input())).resolves.toEqual({ kind: 'error', message });
    });

    it.each([
        ['API_KEY_INVALID', ERROR_MESSAGES.API_KEY_INVALID],
        ['NETWORK', ERROR_MESSAGES.NETWORK_ERROR],
    ] as const)('should report a %s Nearby Search failure as an error', async (code, message) => {
        installFakeGoogle({
            ...createWorld(),
            placesPost: () => {
                throw createAppError(code);
            },
        });
        await expect(searchMeetingPlaces(input())).resolves.toEqual({ kind: 'error', message });
    });

    it('should report an error, not travel-less results, when every Distance Matrix request fails', async () => {
        const world = createWorld();
        installFakeGoogle({
            ...world,
            legacy: (endpoint, params) => {
                if (endpoint === '/distancematrix/json') {
                    throw createAppError('NETWORK');
                }
                return world.legacy(endpoint, params);
            },
        });
        await expect(searchMeetingPlaces(input())).resolves.toEqual({ kind: 'error', message: ERROR_MESSAGES.NETWORK_ERROR });
    });

    it('should return empty only after every radius succeeded with nothing', async () => {
        const calls = installFakeGoogle({ ...createWorld(), placesPost: () => ({}) });
        const result = await searchMeetingPlaces(input());

        expect(result).toEqual({ kind: 'empty', message: ERROR_MESSAGES.NO_PLACES_FOUND });
        // Two people search once, around the route midpoint, from the default radius outwards.
        expect(nearbyCalls(calls).map((call) => radiusOf(call.payload))).toEqual([
            1500, 3000, 5000, 10000, 15000, 20000, 25000, 30000,
        ]);
    });

    it('should stop and make no further client calls once aborted', async () => {
        const controller = new AbortController();
        const world = createWorld();
        const calls = installFakeGoogle({
            ...world,
            legacy: (endpoint, params) => {
                if (endpoint === '/geocode/json') {
                    controller.abort();
                    return new Promise(() => undefined);
                }
                return world.legacy(endpoint, params);
            },
        });

        const result = await searchMeetingPlaces(input(), { signal: controller.signal });

        expect(result).toEqual({ kind: 'error', message: ERROR_MESSAGES.SEARCH_CANCELLED });
        expect(calls.map((call) => call.path)).toEqual(['/geocode/json']);
        // Not even attempted (the real client would refuse an aborted request, hiding the call).
        expect(jest.mocked(googleMapsClient.get)).toHaveBeenCalledTimes(1);
        expect(jest.mocked(placesClient.post)).not.toHaveBeenCalled();
    });

    it('should not search at all when already aborted', async () => {
        const calls = installFakeGoogle(createWorld());
        const controller = new AbortController();
        controller.abort();
        const result = await searchMeetingPlaces(input(), { signal: controller.signal });
        expect(result).toEqual({ kind: 'error', message: ERROR_MESSAGES.SEARCH_CANCELLED });
        expect(calls).toHaveLength(0);
    });

    it('should keep partial results usable when a venue has no rating', async () => {
        installFakeGoogle(createWorld({ venues: [{ ...NEAR_USER, rating: undefined }, FAIR] }));
        const result = await searchMeetingPlaces(input());
        if (result.kind !== 'results') throw new Error(`expected results, got ${result.kind}`);
        expect(result.restaurants.every((r) => Number.isFinite(r.score))).toBe(true);
    });
});

describe('measureVenues', () => {
    const search = async () => {
        const venues = Array.from({ length: 8 }, (_, i) => venueAt(`v${i}`, 37.835 + i / 1000));
        const calls = installFakeGoogle(createWorld({ venues }));
        const result = await searchMeetingPlaces(input());
        if (result.kind !== 'results') throw new Error(`expected results, got ${result.kind}`);
        return { result, calls };
    };

    it('should measure and score the remaining venues without another venue search', async () => {
        const { result, calls } = await search();

        const more = await measureVenues(result.participants, result.moreVenues, 'driving');

        expect(more.map((r) => r.id)).toEqual(['v5', 'v6', 'v7']);
        expect(more[0]).toMatchObject({ maxTimeDifference: 10, averageTravelTime: 35 });
        expect(more[0].travel.map((t) => t.minutes)).toEqual([40, 30]);
        expect(nearbyCalls(calls)).toHaveLength(1);
    });

    it('should reject when no travel time could be looked up', async () => {
        const { result } = await search();
        installFakeGoogle({
            ...createWorld(),
            legacy: () => {
                throw createAppError('NETWORK');
            },
        });

        await expect(measureVenues(result.participants, result.moreVenues, 'driving')).rejects.toMatchObject({ code: 'NETWORK' });
    });
});

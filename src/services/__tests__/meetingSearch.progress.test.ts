import { MeetingSearchInput, SearchProgress, searchMeetingPlaces } from '../meetingSearch';
import { installFakeGoogle } from '../__testUtils__/fakeGoogle';
import { AREA_NAME, createWorld, FAIR, ROAD_MIDPOINT, THEM, USER } from '../__testUtils__/meetingWorld';
import { logger } from '../../utils/logger';

jest.mock('../../api/client', () => ({
    ...jest.requireActual<typeof import('../../api/client')>('../../api/client'),
    googleMapsClient: { get: jest.fn(), clearCache: jest.fn() },
    placesClient: { get: jest.fn(), post: jest.fn(), clearCache: jest.fn() },
}));

const input = (others: MeetingSearchInput['others'] = [{ name: 'Them', address: 'Berkeley', placeId: null, sessionToken: null }]): MeetingSearchInput => ({
    user: { location: USER, address: 'Current Location' },
    others,
    travelMode: 'driving',
    categories: ['cafe'],
});

const collect = () => {
    const events: SearchProgress[] = [];
    return { events, onProgress: (progress: SearchProgress) => events.push(progress) };
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('searchMeetingPlaces progress', () => {
    it('should report resolved → route → midpoint → travel times in order', async () => {
        installFakeGoogle(createWorld());
        const { events, onProgress } = collect();

        await searchMeetingPlaces(input(), { onProgress });

        expect(events.map((event) => event.step)).toEqual(['resolved', 'route', 'midpoint', 'travelTimes', 'travelTimes']);
    });

    it('should describe each step', async () => {
        installFakeGoogle(createWorld());
        const { events, onProgress } = collect();

        await searchMeetingPlaces(input(), { onProgress });

        expect(events[0]).toEqual({
            step: 'resolved',
            participants: [
                { name: 'You', address: 'Current Location', location: USER },
                { name: 'Them', address: 'Berkeley', placeId: null, location: THEM },
            ],
        });
        expect(events[1]).toEqual({
            step: 'route',
            totalDurationMinutes: 20,
            routeSegments: [
                [USER, ROAD_MIDPOINT],
                [THEM, ROAD_MIDPOINT],
            ],
        });
        expect(events[2]).toEqual({ step: 'midpoint', searchCenter: FAIR.location, areaName: AREA_NAME });
        expect(events.slice(3)).toEqual([
            { step: 'travelTimes', completed: 0, total: 3 },
            { step: 'travelTimes', completed: 3, total: 3 },
        ]);
    });

    it('should use straight route segments to the centroid for three people', async () => {
        installFakeGoogle(createWorld());
        const { events, onProgress } = collect();
        const others = [
            { name: 'Them 1', address: 'Berkeley', placeId: null, sessionToken: null },
            { name: 'Them 2', address: 'Emeryville', placeId: null, sessionToken: null },
        ];

        await searchMeetingPlaces(input(others), { onProgress });

        const route = events.find((event) => event.step === 'route');
        expect(route).toMatchObject({ totalDurationMinutes: null });
        expect(route?.step === 'route' && route.routeSegments.map((segment) => segment.length)).toEqual([2, 2, 2]);
    });

    it('should report a null area name without failing the search when reverse geocoding fails', async () => {
        const world = createWorld();
        installFakeGoogle({
            ...world,
            legacy: (endpoint, params) => (params.latlng ? { status: 'OVER_QUERY_LIMIT', results: [] } : world.legacy(endpoint, params)),
        });
        const { events, onProgress } = collect();

        const result = await searchMeetingPlaces(input(), { onProgress });

        expect(result.kind).toBe('results');
        expect(events.find((event) => event.step === 'midpoint')).toMatchObject({ areaName: null });
    });

    it('should not report anything after the search is aborted', async () => {
        installFakeGoogle(createWorld());
        const controller = new AbortController();
        const events: SearchProgress[] = [];

        const result = await searchMeetingPlaces(input(), {
            signal: controller.signal,
            onProgress: (progress) => {
                events.push(progress);
                if (progress.step === 'route') {
                    controller.abort();
                }
            },
        });

        expect(events.map((event) => event.step)).toEqual(['resolved', 'route']);
        expect(result.kind).not.toBe('results');
    });

    it('should keep searching when the progress handler throws', async () => {
        installFakeGoogle(createWorld());
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => false);

        const result = await searchMeetingPlaces(input(), {
            onProgress: () => {
                throw new Error('render failed');
            },
        });

        expect(result.kind).toBe('results');
        warn.mockRestore();
    });
});

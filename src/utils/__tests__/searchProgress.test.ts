import {
    INITIAL_SEARCH_PROGRESS,
    searchProgressReducer,
    type SearchProgressEvent,
    type SearchProgressState,
    type SearchStepStatus,
} from '../searchProgress';

const USER = { latitude: 37.76, longitude: -122.42 };
const THEM = { latitude: 37.8, longitude: -122.26 };
const MIDDLE = { latitude: 37.78, longitude: -122.34 };

const PARTICIPANTS = [
    { name: 'You', address: '2145 Mission St', location: USER },
    { name: 'Them', address: 'Lake Merritt', location: THEM },
];

const RESOLVED: SearchProgressEvent = { step: 'resolved', participants: PARTICIPANTS };
const ROUTE: SearchProgressEvent = {
    step: 'route',
    totalDurationMinutes: 31,
    routeSegments: [
        [USER, MIDDLE],
        [THEM, MIDDLE],
    ],
};
const MIDPOINT: SearchProgressEvent = { step: 'midpoint', searchCenter: MIDDLE, areaName: 'Rincon Hill' };
const travelTimes = (completed: number, total: number): SearchProgressEvent => ({ step: 'travelTimes', completed, total });

const run = (...events: SearchProgressEvent[]): SearchProgressState =>
    events.reduce(searchProgressReducer, INITIAL_SEARCH_PROGRESS);

const statuses = (state: SearchProgressState): SearchStepStatus[] => state.steps.map((step) => step.status);
const values = (state: SearchProgressState): (string | null)[] => state.steps.map((step) => step.value);

describe('searchProgressReducer', () => {
    it('should start with the route step working and nothing filled in', () => {
        expect(INITIAL_SEARCH_PROGRESS.steps.map((step) => step.label)).toEqual([
            'Route between you',
            'Halfway point',
            'Checking travel times',
        ]);
        expect(statuses(INITIAL_SEARCH_PROGRESS)).toEqual(['active', 'pending', 'pending']);
        expect(values(INITIAL_SEARCH_PROGRESS)).toEqual([null, null, null]);
        expect(INITIAL_SEARCH_PROGRESS.progress).toBe(0);
    });

    it('should keep working on the route once addresses are resolved, and remember the participants', () => {
        const state = run(RESOLVED);

        expect(statuses(state)).toEqual(['active', 'pending', 'pending']);
        expect(state.participants).toBe(PARTICIPANTS);
        expect(state.progress).toBeGreaterThan(0);
    });

    it('should finish the route with its total time and move on to the halfway point', () => {
        const state = run(RESOLVED, ROUTE);

        expect(statuses(state)).toEqual(['done', 'active', 'pending']);
        expect(state.steps[0].value).toBe('31 min');
        expect(state.routeSegments).toEqual([
            [USER, MIDDLE],
            [THEM, MIDDLE],
        ]);
    });

    it('should leave the route value empty when the total time is unknown', () => {
        expect(run(RESOLVED, { ...ROUTE, totalDurationMinutes: null }).steps[0].value).toBeNull();
    });

    it('should finish the halfway point with the area name and start checking travel times', () => {
        const state = run(RESOLVED, ROUTE, MIDPOINT);

        expect(statuses(state)).toEqual(['done', 'done', 'active']);
        expect(state.steps[1].value).toBe('Rincon Hill');
        expect(state.searchCenter).toEqual(MIDDLE);
    });

    it('should leave the halfway value empty when the area has no name', () => {
        expect(run(RESOLVED, ROUTE, { ...MIDPOINT, areaName: null }).steps[1].value).toBeNull();
    });

    it('should count travel times as they come in', () => {
        expect(run(RESOLVED, ROUTE, MIDPOINT, travelTimes(0, 20)).steps[2].value).toBe('0 of 20');
        expect(run(RESOLVED, ROUTE, MIDPOINT, travelTimes(0, 20), travelTimes(12, 20)).steps[2].value).toBe('12 of 20');
    });

    it('should mark travel times done once every venue is checked', () => {
        const state = run(RESOLVED, ROUTE, MIDPOINT, travelTimes(0, 20), travelTimes(20, 20));

        expect(statuses(state)).toEqual(['done', 'done', 'done']);
        expect(state.progress).toBe(1);
    });

    it('should mark earlier steps done when travel times start without them', () => {
        const state = run(travelTimes(0, 20));

        expect(statuses(state)).toEqual(['done', 'done', 'active']);
    });

    it('should not step back when a late halfway event arrives after travel times started', () => {
        const state = run(RESOLVED, ROUTE, travelTimes(5, 20), MIDPOINT);

        expect(statuses(state)).toEqual(['done', 'done', 'active']);
        expect(state.steps[1].value).toBe('Rincon Hill');
        expect(state.steps[2].value).toBe('5 of 20');
    });

    it('should only ever move the progress bar forward', () => {
        const events = [RESOLVED, ROUTE, MIDPOINT, travelTimes(0, 20), travelTimes(12, 20), travelTimes(20, 20)];
        const fractions = events.map((_, index) => run(...events.slice(0, index + 1)).progress);

        fractions.slice(1).forEach((fraction, index) => expect(fraction).toBeGreaterThan(fractions[index]));
        expect(run(RESOLVED, ROUTE, travelTimes(10, 20), MIDPOINT).progress).toBe(run(RESOLVED, ROUTE, travelTimes(10, 20)).progress);
    });

    it('should fill the bar in proportion to venues checked', () => {
        const start = run(MIDPOINT, travelTimes(0, 20)).progress;
        const half = run(MIDPOINT, travelTimes(10, 20)).progress;

        expect(half).toBeCloseTo(start + (1 - start) / 2);
    });

    it('should treat an empty travel-time batch as finished rather than dividing by zero', () => {
        const state = run(travelTimes(0, 0));

        expect(state.progress).toBe(1);
        expect(state.steps[2].status).toBe('done');
    });

    it('should not change the state it was given', () => {
        const before = JSON.stringify(INITIAL_SEARCH_PROGRESS);

        run(RESOLVED, ROUTE, MIDPOINT, travelTimes(20, 20));

        expect(JSON.stringify(INITIAL_SEARCH_PROGRESS)).toBe(before);
    });
});

import { SEARCH_PROGRESS_COPY } from '../constants';
import type { Location, Participant } from '../types';
import { formatMinutes } from './searchCopy';

/**
 * Progress events from `searchMeetingPlaces` (mirrors `SearchProgress` in
 * src/services/meetingSearch.ts; the reducer only needs this shape).
 */
export type SearchProgressEvent =
    | { step: 'resolved'; participants: Participant[] }
    | { step: 'route'; totalDurationMinutes: number | null; routeSegments: Location[][] }
    | { step: 'midpoint'; searchCenter: Location; areaName: string | null }
    | { step: 'travelTimes'; completed: number; total: number };

export type SearchStepKey = 'route' | 'midpoint' | 'travelTimes';
export type SearchStepStatus = 'pending' | 'active' | 'done';

export interface SearchStepRow {
    key: SearchStepKey;
    label: string;
    status: SearchStepStatus;
    /** Right-hand value ("31 min", "Rincon Hill", "12 of 20"); null shows nothing. */
    value: string | null;
}

export interface SearchProgressState {
    /** Route, halfway point, travel times, in display order. */
    steps: SearchStepRow[];
    /** Progress bar fill, 0–1. Never decreases. */
    progress: number;
    /** For the loading map: participants with resolved locations (index 0 = the user). */
    participants: Participant[];
    /** For the loading map: one route per participant, ending at the midpoint. */
    routeSegments: Location[][];
    searchCenter: Location | null;
}

/** Progress bar fill reached at each step; travel times fill the rest of the bar. */
export const SEARCH_PROGRESS_FILL = {
    RESOLVED: 0.1,
    ROUTE: 0.3,
    MIDPOINT: 0.4,
    TRAVEL_TIMES_START: 0.45,
} as const;

export const INITIAL_SEARCH_PROGRESS: SearchProgressState = {
    steps: [
        { key: 'route', label: SEARCH_PROGRESS_COPY.STEP_ROUTE, status: 'active', value: null },
        { key: 'midpoint', label: SEARCH_PROGRESS_COPY.STEP_MIDPOINT, status: 'pending', value: null },
        { key: 'travelTimes', label: SEARCH_PROGRESS_COPY.STEP_TRAVEL_TIMES, status: 'pending', value: null },
    ],
    progress: 0,
    participants: [],
    routeSegments: [],
    searchCenter: null,
};

const STATUS_RANK: Record<SearchStepStatus, number> = { pending: 0, active: 1, done: 2 };

/** What an event says about a step: the status it has at least reached, and a new value. */
interface StepUpdate {
    status: SearchStepStatus;
    value?: string | null;
}

type StepUpdates = Partial<Record<SearchStepKey, StepUpdate>>;

/** Applies updates without ever moving a step backwards (events can arrive out of order). */
const updateSteps = (steps: SearchStepRow[], updates: StepUpdates): SearchStepRow[] =>
    steps.map((step) => {
        const update = updates[step.key];
        if (!update) {
            return step;
        }
        return {
            ...step,
            status: STATUS_RANK[update.status] > STATUS_RANK[step.status] ? update.status : step.status,
            value: update.value === undefined ? step.value : update.value,
        };
    });

const travelTimesFill = (completed: number, total: number): number => {
    const fraction = total > 0 ? Math.min(completed / total, 1) : 1;
    return SEARCH_PROGRESS_FILL.TRAVEL_TIMES_START + (1 - SEARCH_PROGRESS_FILL.TRAVEL_TIMES_START) * fraction;
};

/** Folds `searchMeetingPlaces` progress events into the loading card's rows and bar. */
export function searchProgressReducer(state: SearchProgressState, event: SearchProgressEvent): SearchProgressState {
    switch (event.step) {
        case 'resolved':
            return {
                ...state,
                participants: event.participants,
                steps: updateSteps(state.steps, { route: { status: 'active' } }),
                progress: Math.max(state.progress, SEARCH_PROGRESS_FILL.RESOLVED),
            };
        case 'route':
            return {
                ...state,
                routeSegments: event.routeSegments,
                steps: updateSteps(state.steps, {
                    route: {
                        status: 'done',
                        value: event.totalDurationMinutes === null ? null : formatMinutes(event.totalDurationMinutes),
                    },
                    midpoint: { status: 'active' },
                }),
                progress: Math.max(state.progress, SEARCH_PROGRESS_FILL.ROUTE),
            };
        case 'midpoint':
            return {
                ...state,
                searchCenter: event.searchCenter,
                steps: updateSteps(state.steps, {
                    route: { status: 'done' },
                    midpoint: { status: 'done', value: event.areaName },
                    travelTimes: { status: 'active' },
                }),
                progress: Math.max(state.progress, SEARCH_PROGRESS_FILL.MIDPOINT),
            };
        case 'travelTimes':
            return {
                ...state,
                steps: updateSteps(state.steps, {
                    route: { status: 'done' },
                    midpoint: { status: 'done' },
                    travelTimes: {
                        status: event.completed >= event.total ? 'done' : 'active',
                        value: SEARCH_PROGRESS_COPY.countOf(event.completed, event.total),
                    },
                }),
                progress: Math.max(state.progress, travelTimesFill(event.completed, event.total)),
            };
    }
}

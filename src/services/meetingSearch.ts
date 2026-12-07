import { throwIfAborted } from '../api/apiErrors';
import { ERROR_MESSAGES } from '../constants/messages';
import { SEARCH_RADIUS } from '../constants/map';
import { Location, Participant, PlaceCategory, PlaceSummary, Restaurant, TravelMode } from '../types';
import { isAppError, isCancellation, toUserMessage } from '../utils/errors';
import { haversineDistance } from '../utils/geo';
import { logger } from '../utils/logger';
import { getBatchTravelInfo } from './distanceMatrix';
import { resolveLocation, reverseGeocodeAreaName } from './geocoding';
import { calculateRoadMidpoint, findPracticalMidpoint } from './midpoint';
import { searchNearbyPlaces } from './placesSearch';
import { scoreVenue } from './scoring';

/**
 * Venues measured with Distance Matrix, nearest the center first. Each costs one billed element
 * per participant, and every result shown is one of them.
 */
const MAX_TRAVEL_CANDIDATES = 10;
/** Main search radii: start at the default and widen only while nothing is found. */
const VENUE_SEARCH_RADII = SEARCH_RADIUS.EXPANDED.filter((radius) => radius >= SEARCH_RADIUS.DEFAULT);
const USER_NAME = 'You';

export interface MeetingSearchInput {
    user: { location: Location; address: string };
    others: { name: string; address: string; placeId: string | null; sessionToken: string | null }[];
    travelMode: TravelMode;
    categories: PlaceCategory[];
}

export type MeetingSearchResult =
    | { kind: 'results'; restaurants: Restaurant[]; participants: Participant[]; searchCenter: Location }
    | { kind: 'empty'; message: string }
    | { kind: 'error'; message: string };

export type SearchProgress =
    | { step: 'resolved'; participants: Participant[] }
    | { step: 'route'; totalDurationMinutes: number | null; routeSegments: Location[][] }
    | { step: 'midpoint'; searchCenter: Location; areaName: string | null }
    /** Counts venues: 0/total first, then after each Distance Matrix request. */
    | { step: 'travelTimes'; completed: number; total: number };

export interface MeetingSearchOptions {
    signal?: AbortSignal;
    onProgress?: (progress: SearchProgress) => void;
}

type Emit = (progress: SearchProgress) => void;

async function resolveParticipants(input: MeetingSearchInput, signal?: AbortSignal): Promise<Participant[]> {
    const locations = await Promise.all(
        input.others.map((other) => resolveLocation(other.address, other.placeId, other.sessionToken, signal))
    );
    return [
        { name: USER_NAME, address: input.user.address, location: input.user.location },
        ...input.others.map((other, index) => ({
            name: other.name,
            address: other.address,
            placeId: other.placeId,
            location: locations[index],
        })),
    ];
}

async function findVenues(center: Location, categories: PlaceCategory[], signal?: AbortSignal): Promise<PlaceSummary[]> {
    for (const radiusMeters of VENUE_SEARCH_RADII) {
        const venues = await searchNearbyPlaces({ center, radiusMeters, categories, signal });
        if (venues.length > 0) {
            return venues;
        }
    }
    return [];
}

const nearestTo = (center: Location, venues: PlaceSummary[], limit: number): PlaceSummary[] => {
    const distance = (venue: PlaceSummary) =>
        haversineDistance(center.latitude, center.longitude, venue.latitude, venue.longitude);
    return [...venues].sort((a, b) => distance(a) - distance(b)).slice(0, limit);
};

async function runSearch(input: MeetingSearchInput, emit: Emit, signal?: AbortSignal): Promise<MeetingSearchResult> {
    const { travelMode, categories } = input;
    throwIfAborted(signal);
    if (input.others.length === 0) {
        return { kind: 'error', message: ERROR_MESSAGES.PARTNER_LOCATION_INVALID };
    }

    const participants = await resolveParticipants(input, signal);
    throwIfAborted(signal);
    emit({ step: 'resolved', participants });

    const locations = [input.user.location, ...participants.slice(1).flatMap((p) => (p.location ? [p.location] : []))];
    const route = await calculateRoadMidpoint(locations, travelMode, signal);
    throwIfAborted(signal);
    emit({ step: 'route', totalDurationMinutes: route.totalDurationMinutes, routeSegments: route.routeSegments });

    // A route midpoint is already halfway by travel time, so only a centroid (3+ people, or no route
    // between two) is moved onto a venue. That step costs its own Nearby Search and Distance Matrix call.
    const isHalfwayByTime = route.totalDurationMinutes !== null;
    const searchCenter = isHalfwayByTime
        ? route.midpoint
        : await findPracticalMidpoint(locations, route.midpoint, travelMode, categories, signal);
    throwIfAborted(signal);

    // The area name is decorative: look it up alongside the venue search and never fail on it.
    const areaAnnounced = reverseGeocodeAreaName(searchCenter, signal).then((areaName) =>
        emit({ step: 'midpoint', searchCenter, areaName })
    );
    const venues = await findVenues(searchCenter, categories, signal);
    await areaAnnounced;
    throwIfAborted(signal);

    if (venues.length === 0) {
        return { kind: 'empty', message: ERROR_MESSAGES.NO_PLACES_FOUND };
    }

    const candidates = nearestTo(searchCenter, venues, MAX_TRAVEL_CANDIDATES);
    emit({ step: 'travelTimes', completed: 0, total: candidates.length });
    const travel = await getBatchTravelInfo(locations, candidates, travelMode, {
        signal,
        onProgress: (completed, total) => emit({ step: 'travelTimes', completed, total }),
    });
    throwIfAborted(signal);

    const restaurants: Restaurant[] = candidates
        .map((venue, index) => {
            const venueTravel = travel[index] ?? [];
            return { ...venue, travel: venueTravel, ...scoreVenue(venueTravel, venue.rating) };
        })
        .sort((a, b) => b.score - a.score);

    return { kind: 'results', restaurants, participants, searchCenter };
}

/**
 * Finds fair meeting places for the user and the other participants. Never rejects: API
 * failures come back as `error` with a user-safe message, `empty` means every API call
 * succeeded but found nothing. After `signal` aborts no further API calls are made, no
 * progress is reported, and the result is a cancellation `error` the caller should ignore.
 */
export async function searchMeetingPlaces(
    input: MeetingSearchInput,
    options: MeetingSearchOptions = {}
): Promise<MeetingSearchResult> {
    const { signal, onProgress } = options;
    let isSettled = false;

    const emit: Emit = (progress) => {
        if (isSettled || signal?.aborted || !onProgress) {
            return;
        }
        try {
            onProgress(progress);
        } catch (error) {
            logger.warn('Search progress handler failed:', error instanceof Error ? error.message : 'unknown error');
        }
    };

    try {
        return await runSearch(input, emit, signal);
    } catch (error) {
        if (signal?.aborted || isCancellation(error)) {
            return { kind: 'error', message: ERROR_MESSAGES.SEARCH_CANCELLED };
        }
        logger.error(`Meeting search failed: ${isAppError(error) ? error.code : 'UNKNOWN'}`);
        return { kind: 'error', message: toUserMessage(error, ERROR_MESSAGES.RESTAURANT_SEARCH_FAILED) };
    } finally {
        isSettled = true;
    }
}

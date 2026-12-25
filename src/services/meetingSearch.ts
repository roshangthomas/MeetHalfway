import { throwIfAborted } from '../api/apiErrors';
import { ERROR_MESSAGES } from '../constants/messages';
import { MAX_RESULTS, SEARCH_RADIUS } from '../constants/map';
import { Location, Participant, PlaceCategory, PlaceSummary, Restaurant, TravelMode } from '../types';
import { isAppError, isCancellation, toUserMessage } from '../utils/errors';
import { haversineDistance } from '../utils/geo';
import { logger } from '../utils/logger';
import { getBatchTravelInfo, type TravelBatchOptions } from './distanceMatrix';
import { resolveLocation, reverseGeocodeAreaName } from './geocoding';
import { calculateRoadMidpoint } from './midpoint';
import { searchNearbyPlaces } from './placesSearch';
import { scoreVenue } from './scoring';

const USER_NAME = 'You';

export interface MeetingSearchInput {
    user: { location: Location; address: string };
    others: { name: string; address: string; placeId: string | null; sessionToken: string | null }[];
    travelMode: TravelMode;
    categories: PlaceCategory[];
}

export type MeetingSearchResult =
    | {
          kind: 'results';
          restaurants: Restaurant[];
          /** The other venues found, nearest the center first, for `measureVenues` on request. */
          moreVenues: PlaceSummary[];
          participants: Participant[];
          searchCenter: Location;
      }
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
    for (const radiusMeters of SEARCH_RADIUS.EXPANDED) {
        const venues = await searchNearbyPlaces({ center, radiusMeters, categories, signal });
        if (venues.length > 0) {
            return venues;
        }
    }
    return [];
}

const nearestFirst = (center: Location, venues: PlaceSummary[]): PlaceSummary[] => {
    const distance = (venue: PlaceSummary) =>
        haversineDistance(center.latitude, center.longitude, venue.latitude, venue.longitude);
    return [...venues].sort((a, b) => distance(a) - distance(b));
};

const knownLocations = (participants: Participant[]): Location[] =>
    participants.flatMap((participant) => (participant.location ? [participant.location] : []));

/**
 * Looks up every participant's travel time to each venue and scores it, in the order given.
 * Rejects with an AppError when no travel time could be looked up.
 */
export async function measureVenues(
    participants: Participant[],
    venues: PlaceSummary[],
    travelMode: TravelMode,
    options: TravelBatchOptions = {}
): Promise<Restaurant[]> {
    const travel = await getBatchTravelInfo(knownLocations(participants), venues, travelMode, options);
    return venues.map((venue, index) => {
        const venueTravel = travel[index] ?? [];
        return { ...venue, travel: venueTravel, ...scoreVenue(venueTravel, venue.rating) };
    });
}

async function runSearch(input: MeetingSearchInput, emit: Emit, signal?: AbortSignal): Promise<MeetingSearchResult> {
    const { travelMode, categories } = input;
    throwIfAborted(signal);
    if (input.others.length === 0) {
        return { kind: 'error', message: ERROR_MESSAGES.PARTNER_LOCATION_INVALID };
    }

    const participants = await resolveParticipants(input, signal);
    throwIfAborted(signal);
    emit({ step: 'resolved', participants });

    const route = await calculateRoadMidpoint(knownLocations(participants), travelMode, signal);
    throwIfAborted(signal);
    emit({ step: 'route', totalDurationMinutes: route.totalDurationMinutes, routeSegments: route.routeSegments });

    const searchCenter = route.midpoint;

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

    const ordered = nearestFirst(searchCenter, venues);
    const candidates = ordered.slice(0, MAX_RESULTS.PER_BATCH);
    emit({ step: 'travelTimes', completed: 0, total: candidates.length });
    const measured = await measureVenues(participants, candidates, travelMode, {
        signal,
        onProgress: (completed, total) => emit({ step: 'travelTimes', completed, total }),
    });
    throwIfAborted(signal);

    return {
        kind: 'results',
        restaurants: measured.sort((a, b) => b.score - a.score),
        moreVenues: ordered.slice(MAX_RESULTS.PER_BATCH),
        participants,
        searchCenter,
    };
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

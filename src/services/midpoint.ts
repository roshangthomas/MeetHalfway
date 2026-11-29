import { CACHE_TTL, ENDPOINTS, googleMapsClient } from '../api/client';
import { isFatalApiError } from '../api/apiErrors';
import { MAX_RESULTS, SEARCH_RADIUS } from '../constants/map';
import { Location, PlaceCategory, TravelMode } from '../types';
import { DirectionsLeg, DirectionsStep, isDirectionsResponse, LatLngLiteral } from '../types/api';
import { isAppError } from '../utils/errors';
import { haversineDistance } from '../utils/geo';
import { logger } from '../utils/logger';
import { decodePolyline, pointAlongPath, splitPathAt } from '../utils/polyline';
import { getBatchTravelInfo } from './distanceMatrix';
import { searchNearbyPlaces } from './placesSearch';
import { scoreVenue } from './scoring';

const SECONDS_PER_MINUTE = 60;
/** Endpoints closer than this are treated as the same place (no route needed). */
const SAME_PLACE_METERS = 1;

export interface RouteMidpoint {
    midpoint: Location;
    /** Door-to-door time between the two people; null for 3+ people or when no route was found. */
    totalDurationMinutes: number | null;
    /** One path per participant (in input order), each ending at the midpoint. */
    routeSegments: Location[][];
}

/** Geometric centroid of the locations. */
export const calculateMidpoint = (locations: Location[]): Location => ({
    latitude: locations.reduce((sum, l) => sum + l.latitude, 0) / locations.length,
    longitude: locations.reduce((sum, l) => sum + l.longitude, 0) / locations.length,
});

const toLocation = ({ lat, lng }: LatLngLiteral): Location => ({ latitude: lat, longitude: lng });

const straightSegments = (locations: Location[], midpoint: Location): Location[][] =>
    locations.map((location) => [location, midpoint]);

const centroidRoute = (locations: Location[]): RouteMidpoint => {
    const midpoint = calculateMidpoint(locations);
    return { midpoint, totalDurationMinutes: null, routeSegments: straightSegments(locations, midpoint) };
};

/**
 * The point `ratio` of the way through a step, assuming uniform speed within it: along the step's
 * own polyline when it has one (so curving roads stay on the road), else on the straight line.
 */
function pointWithinStep(step: DirectionsStep, ratio: number): Location {
    const path = step.polyline ? decodePolyline(step.polyline.points) : [];
    if (path.length >= 2) {
        return pointAlongPath(path, ratio);
    }
    const from = toLocation(step.start_location);
    const to = toLocation(step.end_location);
    return {
        latitude: from.latitude + (to.latitude - from.latitude) * ratio,
        longitude: from.longitude + (to.longitude - from.longitude) * ratio,
    };
}

/** The point reached after half the leg's travel time, interpolated by time within its step. */
function timeMidpoint(leg: DirectionsLeg): Location | null {
    const totalSeconds = leg.steps.reduce((sum, step) => sum + step.duration.value, 0);
    if (totalSeconds <= 0) {
        return null;
    }
    const halfSeconds = totalSeconds / 2;
    let elapsed = 0;
    for (const step of leg.steps) {
        const stepSeconds = step.duration.value;
        if (elapsed + stepSeconds >= halfSeconds) {
            const ratio = stepSeconds > 0 ? (halfSeconds - elapsed) / stepSeconds : 0;
            return pointWithinStep(step, ratio);
        }
        elapsed += stepSeconds;
    }
    return null;
}

/**
 * Two people: the point halfway along the route by travel time for the selected mode.
 * Three or more: the centroid. Transient failures fall back to the centroid; a rejected key,
 * exhausted quota or cancellation propagates.
 */
export async function calculateRoadMidpoint(
    locations: Location[],
    mode: TravelMode,
    signal?: AbortSignal
): Promise<RouteMidpoint> {
    if (locations.length !== 2) {
        return centroidRoute(locations);
    }
    const [from, to] = locations;
    if (haversineDistance(from.latitude, from.longitude, to.latitude, to.longitude) < SAME_PLACE_METERS) {
        return { midpoint: from, totalDurationMinutes: 0, routeSegments: straightSegments(locations, from) };
    }

    try {
        const response = await googleMapsClient.get(
            ENDPOINTS.directions,
            { origin: `${from.latitude},${from.longitude}`, destination: `${to.latitude},${to.longitude}`, mode },
            isDirectionsResponse,
            { cacheTTL: CACHE_TTL.DIRECTIONS, signal }
        );
        const route = response.routes[0];
        const leg = route?.legs[0];
        const midpoint = leg ? timeMidpoint(leg) : null;
        if (!route || !leg || !midpoint) {
            return centroidRoute(locations);
        }

        const totalSeconds = leg.steps.reduce((sum, step) => sum + step.duration.value, 0);
        const path = route.overview_polyline ? decodePolyline(route.overview_polyline.points) : [];
        return {
            midpoint,
            totalDurationMinutes: Math.round(totalSeconds / SECONDS_PER_MINUTE),
            routeSegments: path.length >= 2 ? splitPathAt(path, midpoint) : straightSegments(locations, midpoint),
        };
    } catch (error) {
        if (isFatalApiError(error)) {
            throw error;
        }
        logger.warn(`Road midpoint unavailable (${isAppError(error) ? error.code : 'UNKNOWN'}); using the centroid`);
        return centroidRoute(locations);
    }
}

/**
 * Moves the meeting point onto a real venue near `start`: the nearby venue (of the user's
 * categories) with the best complete travel data. Venues with unknown travel never win; when
 * nothing qualifies, or on a transient failure, `start` is returned.
 */
export async function findPracticalMidpoint(
    locations: Location[],
    start: Location,
    mode: TravelMode,
    categories: PlaceCategory[],
    signal?: AbortSignal
): Promise<Location> {
    try {
        let venues: Awaited<ReturnType<typeof searchNearbyPlaces>> = [];
        for (const radiusMeters of SEARCH_RADIUS.EXPANDED) {
            venues = await searchNearbyPlaces({ center: start, radiusMeters, categories, signal });
            if (venues.length > 0) {
                break;
            }
        }
        if (venues.length === 0) {
            return start;
        }

        const distanceFromStart = (venue: Location) =>
            haversineDistance(start.latitude, start.longitude, venue.latitude, venue.longitude);
        const candidates = [...venues]
            .sort((a, b) => distanceFromStart(a) - distanceFromStart(b))
            .slice(0, MAX_RESULTS.VENUES_FOR_MIDPOINT);
        const travel = await getBatchTravelInfo(locations, candidates, mode, { signal });

        let best: Location = start;
        let bestScore = -Infinity;
        for (const [index, venue] of candidates.entries()) {
            const result = scoreVenue(travel[index] ?? [], venue.rating);
            if (result.maxTimeDifference !== null && result.score > bestScore) {
                best = { latitude: venue.latitude, longitude: venue.longitude };
                bestScore = result.score;
            }
        }
        return best;
    } catch (error) {
        if (isFatalApiError(error)) {
            throw error;
        }
        logger.warn(`Practical midpoint unavailable (${isAppError(error) ? error.code : 'UNKNOWN'}); using the route midpoint`);
        return start;
    }
}

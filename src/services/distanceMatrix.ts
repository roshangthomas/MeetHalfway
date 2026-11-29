import { CACHE_TTL, ENDPOINTS, googleMapsClient } from '../api/client';
import { appErrorFromFailure, createAppError, isFatalApiError } from '../api/apiErrors';
import { Location, ParticipantTravel, TravelMode } from '../types';
import { DistanceMatrixElement, isDistanceMatrixResponse } from '../types/api';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

/** Legacy Distance Matrix limits: ≤ 25 origins, ≤ 25 destinations, ≤ 100 elements per request. */
const MAX_ORIGINS = 25;
const MAX_DESTINATIONS = 25;
const MAX_ELEMENTS = 100;
const SECONDS_PER_MINUTE = 60;

export interface VenueLocation {
    id: string;
    latitude: number;
    longitude: number;
}

export interface TravelBatchOptions {
    signal?: AbortSignal;
    /** Called after each request settles with the number of venues done so far. */
    onProgress?: (completedVenues: number, totalVenues: number) => void;
}

const UNKNOWN_TRAVEL: ParticipantTravel = {
    minutes: null,
    durationText: null,
    distanceMeters: null,
    distanceText: null,
};

/** Destinations per request that keep origins × destinations within the element limit. */
export const destinationsPerRequest = (originCount: number): number =>
    Math.max(1, Math.min(MAX_DESTINATIONS, Math.floor(MAX_ELEMENTS / Math.max(1, originCount))));

const formatLocation = (location: Location): string => `${location.latitude},${location.longitude}`;

const toParticipantTravel = (element: DistanceMatrixElement | undefined): ParticipantTravel => {
    if (!element || element.status !== 'OK' || !element.duration) {
        return UNKNOWN_TRAVEL;
    }
    return {
        minutes: Math.round(element.duration.value / SECONDS_PER_MINUTE),
        durationText: element.duration.text,
        distanceMeters: element.distance?.value ?? null,
        distanceText: element.distance?.text ?? null,
    };
};

async function requestBatch(
    origins: Location[],
    venues: VenueLocation[],
    mode: TravelMode,
    signal?: AbortSignal
): Promise<ParticipantTravel[][]> {
    const response = await googleMapsClient.get(
        ENDPOINTS.distanceMatrix,
        {
            origins: origins.map(formatLocation).join('|'),
            destinations: venues.map(formatLocation).join('|'),
            mode,
        },
        isDistanceMatrixResponse,
        { cacheTTL: CACHE_TTL.DISTANCE_MATRIX, signal }
    );

    return venues.map((_, venueIndex) =>
        origins.map((__, originIndex) => toParticipantTravel(response.rows[originIndex]?.elements[venueIndex]))
    );
}

const chunk = <T>(items: T[], size: number): T[][] =>
    Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

/**
 * Travel from every origin to every venue, as `result[venueIndex][originIndex]`.
 * A failed element or a failed request yields null travel for the affected venues; a rejected
 * key, exhausted quota or cancellation is rethrown because no other request can succeed.
 * When every request fails, the last failure is rethrown: results with no travel data at all
 * would hide the problem (e.g. being offline) behind a list of unranked venues.
 */
export async function getBatchTravelInfo(
    origins: Location[],
    venues: VenueLocation[],
    mode: TravelMode,
    options: TravelBatchOptions = {}
): Promise<ParticipantTravel[][]> {
    const { signal, onProgress } = options;
    if (venues.length === 0) {
        return [];
    }
    if (origins.length === 0 || origins.length > MAX_ORIGINS) {
        throw createAppError('INVALID_REQUEST');
    }

    let completed = 0;
    let failedBatches = 0;
    let lastFailure: AppError | null = null;
    const batches = chunk(venues, destinationsPerRequest(origins.length));
    const results = await Promise.all(
        batches.map(async (batch) => {
            let travel: ParticipantTravel[][];
            try {
                travel = await requestBatch(origins, batch, mode, signal);
            } catch (error) {
                if (isFatalApiError(error)) {
                    throw error;
                }
                lastFailure = appErrorFromFailure(error);
                failedBatches += 1;
                logger.warn(`Distance Matrix batch failed: ${lastFailure.code}`);
                travel = batch.map(() => origins.map(() => UNKNOWN_TRAVEL));
            }
            completed += batch.length;
            onProgress?.(completed, venues.length);
            return travel;
        })
    );
    if (lastFailure && failedBatches === batches.length) {
        throw lastFailure;
    }
    return results.flat();
}

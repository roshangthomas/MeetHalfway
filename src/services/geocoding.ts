import { CACHE_TTL, ENDPOINTS, googleMapsClient } from '../api/client';
import { ERROR_MESSAGES } from '../constants/messages';
import { Location } from '../types';
import { isGeocodingResponse } from '../types/api';
import { AppError, isAppError, isCancellation } from '../utils/errors';
import { logger } from '../utils/logger';
import { resolvePlaceLocation } from './autocomplete';

/** Most specific first: a neighbourhood name reads best, a city name is the fallback. */
const AREA_TYPES = ['neighborhood', 'sublocality', 'locality'] as const;
const LATLNG_DECIMALS = 6;

const invalidAddress = (): AppError => new AppError('GEOCODING_FAILED', ERROR_MESSAGES.PARTNER_LOCATION_INVALID);

/** Legacy Geocoding: address text → coordinates of the best match. */
export async function geocodeAddress(address: string, signal?: AbortSignal): Promise<Location> {
    if (!address.trim()) {
        throw invalidAddress();
    }

    const response = await googleMapsClient.get(ENDPOINTS.geocode, { address }, isGeocodingResponse, {
        cacheTTL: CACHE_TTL.GEOCODE,
        signal,
    });

    const [best] = response.results;
    if (!best) {
        throw invalidAddress();
    }
    return { latitude: best.geometry.location.lat, longitude: best.geometry.location.lng };
}

/**
 * Coordinates for a participant: the selected prediction's place (ending its autocomplete
 * session) when there is one, otherwise — or if that lookup fails — the geocoded address.
 */
export async function resolveLocation(
    address: string,
    placeId?: string | null,
    sessionToken?: string | null,
    signal?: AbortSignal
): Promise<Location> {
    if (placeId) {
        try {
            const { location } = await resolvePlaceLocation(placeId, sessionToken ?? null, signal);
            return location;
        } catch (error) {
            if (isCancellation(error)) {
                throw error;
            }
            logger.warn(`Place lookup failed (${isAppError(error) ? error.code : 'UNKNOWN'}); geocoding the address instead`);
        }
    }
    return geocodeAddress(address, signal);
}

/**
 * A human-friendly name for the area around a point ("Mission District"), or null.
 * Purely decorative: every failure resolves to null.
 */
export async function reverseGeocodeAreaName(location: Location, signal?: AbortSignal): Promise<string | null> {
    try {
        const response = await googleMapsClient.get(
            ENDPOINTS.geocode,
            {
                latlng: `${location.latitude.toFixed(LATLNG_DECIMALS)},${location.longitude.toFixed(LATLNG_DECIMALS)}`,
                result_type: AREA_TYPES.join('|'),
            },
            isGeocodingResponse,
            { cacheTTL: CACHE_TTL.GEOCODE, signal }
        );

        const components = response.results[0]?.address_components ?? [];
        for (const type of AREA_TYPES) {
            const match = components.find((component) => component.types.includes(type));
            if (match) {
                return match.long_name || match.short_name || null;
            }
        }
        return null;
    } catch (error) {
        if (!isCancellation(error)) {
            logger.warn(`Area name lookup failed: ${isAppError(error) ? error.code : 'UNKNOWN'}`);
        }
        return null;
    }
}

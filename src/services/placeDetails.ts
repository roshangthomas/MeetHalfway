import { CACHE_TTL, PLACES_PATHS, placesClient } from '../api/client';
import { ERROR_MESSAGES } from '../constants/messages';
import { PlaceDetails } from '../types';
import { isPlaceResource, PlaceResource } from '../types/api';
import { AppError, isAppError } from '../utils/errors';

/** The app is English-only; weekday descriptions must use English day names. */
const DETAILS_LANGUAGE = 'en';

/** Every field is billed at the Enterprise tier or below; `editorialSummary` would raise it to Enterprise + Atmosphere. */
const DETAILS_FIELD_MASK = [
    'id',
    'nationalPhoneNumber',
    'regularOpeningHours.weekdayDescriptions',
    'currentOpeningHours.openNow',
    'utcOffsetMinutes',
].join(',');

async function fetchPlace(placeId: string, signal?: AbortSignal): Promise<PlaceResource> {
    // English day names, so the detail screen can find today's entry by name (order varies by locale).
    const params = { languageCode: DETAILS_LANGUAGE };
    try {
        return await placesClient.get(PLACES_PATHS.place(placeId), params, isPlaceResource, {
            fieldMask: DETAILS_FIELD_MASK,
            cacheTTL: CACHE_TTL.PLACE_DETAILS,
            signal,
        });
    } catch (error) {
        // The standard NOT_FOUND message is about an address the user typed.
        if (isAppError(error) && error.code === 'NOT_FOUND') {
            throw new AppError('NOT_FOUND', ERROR_MESSAGES.PLACE_NOT_FOUND);
        }
        throw error;
    }
}

/** Place Details (New) for the detail screen: phone, hours, live open state, UTC offset. */
export async function getPlaceDetails(placeId: string, signal?: AbortSignal): Promise<PlaceDetails> {
    const place = await fetchPlace(placeId, signal);
    const weekdayDescriptions = place.regularOpeningHours?.weekdayDescriptions ?? [];
    return {
        phoneNumber: place.nationalPhoneNumber ?? null,
        openingHours: weekdayDescriptions.length > 0 ? { weekdayDescriptions } : null,
        isOpenNow: place.currentOpeningHours?.openNow ?? null,
        utcOffsetMinutes: place.utcOffsetMinutes ?? null,
    };
}

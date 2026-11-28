import { CACHE_TTL, PLACES_PATHS, placesClient } from '../api/client';
import { PlaceDetails } from '../types';
import { isPlaceResource } from '../types/api';

const DETAILS_FIELD_MASK = [
    'id',
    'nationalPhoneNumber',
    'regularOpeningHours.weekdayDescriptions',
    'currentOpeningHours.openNow',
    'utcOffsetMinutes',
    'editorialSummary',
].join(',');

/** Place Details (New) for the detail screen: phone, hours, live open state, UTC offset, summary. */
export async function getPlaceDetails(placeId: string, signal?: AbortSignal): Promise<PlaceDetails> {
    const place = await placesClient.get(PLACES_PATHS.place(placeId), {}, isPlaceResource, {
        fieldMask: DETAILS_FIELD_MASK,
        cacheTTL: CACHE_TTL.PLACE_DETAILS,
        signal,
    });

    const weekdayDescriptions = place.regularOpeningHours?.weekdayDescriptions ?? [];
    return {
        phoneNumber: place.nationalPhoneNumber ?? null,
        openingHours: weekdayDescriptions.length > 0 ? { weekdayDescriptions } : null,
        isOpenNow: place.currentOpeningHours?.openNow ?? null,
        utcOffsetMinutes: place.utcOffsetMinutes ?? null,
        editorialSummary: place.editorialSummary?.text ?? null,
    };
}

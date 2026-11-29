import { CACHE_TTL, PLACES_PATHS, placesClient } from '../api/client';
import { createAppError } from '../api/apiErrors';
import { SEARCH_RADIUS } from '../constants/map';
import { Location } from '../types';
import { isPlaceResource, isPlacesAutocompleteResponse, PlacePrediction } from '../types/api';

const AUTOCOMPLETE_FIELD_MASK = 'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text';
const PLACE_LOCATION_FIELD_MASK = 'id,location,formattedAddress';

interface PredictionOptions {
    /** One token per autocomplete session; the Details call that follows must reuse it. */
    sessionToken: string;
    /** Results near this point rank higher. Omitted when the user's location is unknown. */
    bias?: Location | null;
    signal?: AbortSignal;
}

/** Autocomplete (New): place predictions for partially typed input. */
export async function getPlacePredictions(input: string, options: PredictionOptions): Promise<PlacePrediction[]> {
    const { sessionToken, bias, signal } = options;
    const body = {
        input,
        sessionToken,
        ...(bias
            ? {
                  locationBias: {
                      circle: {
                          center: { latitude: bias.latitude, longitude: bias.longitude },
                          radius: SEARCH_RADIUS.MAX,
                      },
                  },
              }
            : {}),
    };

    const response = await placesClient.post(PLACES_PATHS.autocomplete, body, isPlacesAutocompleteResponse, {
        fieldMask: AUTOCOMPLETE_FIELD_MASK,
        cacheTTL: CACHE_TTL.PLACES_AUTOCOMPLETE,
        signal,
    });

    return (response.suggestions ?? []).flatMap((suggestion) =>
        suggestion.placePrediction
            ? [{ place_id: suggestion.placePrediction.placeId, description: suggestion.placePrediction.text.text }]
            : []
    );
}

/**
 * Place Details (New) with the essentials-only mask. Passing the autocomplete session token
 * ends that session, so the caller must start a new token for any further typing.
 */
export async function resolvePlaceLocation(
    placeId: string,
    sessionToken: string | null,
    signal?: AbortSignal
): Promise<{ location: Location; address: string }> {
    const place = await placesClient.get(
        PLACES_PATHS.place(placeId),
        sessionToken ? { sessionToken } : {},
        isPlaceResource,
        { fieldMask: PLACE_LOCATION_FIELD_MASK, cacheTTL: CACHE_TTL.PLACE_DETAILS, signal }
    );

    if (!place.location) {
        throw createAppError('SERVER');
    }

    return {
        location: { latitude: place.location.latitude, longitude: place.location.longitude },
        address: place.formattedAddress ?? '',
    };
}

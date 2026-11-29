import { CACHE_TTL, PLACES_PATHS, placesClient } from '../api/client';
import { SEARCH_RADIUS } from '../constants/map';
import { Location, PlaceCategory, PlaceSummary } from '../types';
import { isPlacesNearbyResponse, PlaceResource } from '../types/api';
import { buildPhotoUrl } from '../utils/photos';
import { priceLevelFromApi } from '../utils/priceLevel';

/** Nearby Search (New) returns at most 20 places per request. */
const MAX_NEARBY_RESULTS = 20;
const MAX_PHOTOS_PER_PLACE = 3;
const MIN_RADIUS_METERS = 1;
const CLOSED_BUSINESS_STATUSES: ReadonlySet<string> = new Set(['CLOSED_TEMPORARILY', 'CLOSED_PERMANENTLY']);

const NEARBY_FIELD_MASK = [
    'places.id',
    'places.displayName',
    'places.formattedAddress',
    'places.shortFormattedAddress',
    'places.location',
    'places.rating',
    'places.userRatingCount',
    'places.priceLevel',
    'places.photos',
    'places.types',
    'places.businessStatus',
    'places.currentOpeningHours.openNow',
].join(',');

export interface NearbySearchParams {
    center: Location;
    radiusMeters: number;
    categories: PlaceCategory[];
    signal?: AbortSignal;
}

/** The single mapping from a Places API (New) place to the app's venue shape. */
export function toPlaceSummary(place: PlaceResource): PlaceSummary | null {
    if (!place.id || !place.displayName || !place.location) {
        return null;
    }
    return {
        id: place.id,
        name: place.displayName.text,
        latitude: place.location.latitude,
        longitude: place.location.longitude,
        // The short form ("300 Webster St, Oakland") reads better on cards; fall back to the full one.
        address: place.shortFormattedAddress ?? place.formattedAddress ?? null,
        rating: place.rating ?? null,
        totalRatings: place.userRatingCount ?? null,
        priceLevel: priceLevelFromApi(place.priceLevel),
        types: place.types ?? [],
        photoUrls: (place.photos ?? []).slice(0, MAX_PHOTOS_PER_PLACE).map((photo) => buildPhotoUrl(photo.name)),
        isOpenNow: place.currentOpeningHours?.openNow ?? null,
    };
}

const isOperating = (place: PlaceResource): boolean =>
    place.businessStatus === undefined || !CLOSED_BUSINESS_STATUSES.has(place.businessStatus);

/** Nearby Search (New) for all selected categories in one request; closed businesses are dropped. */
export async function searchNearbyPlaces({
    center,
    radiusMeters,
    categories,
    signal,
}: NearbySearchParams): Promise<PlaceSummary[]> {
    const radius = Math.min(SEARCH_RADIUS.MAX, Math.max(MIN_RADIUS_METERS, radiusMeters));
    const body = {
        includedTypes: categories,
        maxResultCount: MAX_NEARBY_RESULTS,
        locationRestriction: {
            circle: { center: { latitude: center.latitude, longitude: center.longitude }, radius },
        },
    };

    const response = await placesClient.post(PLACES_PATHS.searchNearby, body, isPlacesNearbyResponse, {
        fieldMask: NEARBY_FIELD_MASK,
        cacheTTL: CACHE_TTL.PLACES_NEARBY,
        signal,
    });

    return (response.places ?? []).filter(isOperating).flatMap((place) => {
        const summary = toPlaceSummary(place);
        return summary ? [summary] : [];
    });
}

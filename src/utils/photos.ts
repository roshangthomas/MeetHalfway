import { GOOGLE_MAPS_API_KEY } from '../config/env';

const PLACES_MEDIA_BASE_URL = 'https://places.googleapis.com/v1';
const DEFAULT_PHOTO_WIDTH_PX = 800;
const MIN_PHOTO_WIDTH_PX = 1;
const MAX_PHOTO_WIDTH_PX = 4800;

/**
 * Media URL for a Places API (New) photo resource name (`places/{id}/photos/{ref}`).
 * The endpoint redirects to the image, so it can be handed straight to expo-image.
 */
export function buildPhotoUrl(photoName: string, maxWidthPx: number = DEFAULT_PHOTO_WIDTH_PX): string {
    const width = Math.min(MAX_PHOTO_WIDTH_PX, Math.max(MIN_PHOTO_WIDTH_PX, Math.round(maxWidthPx)));
    return `${PLACES_MEDIA_BASE_URL}/${photoName}/media?maxWidthPx=${width}&key=${GOOGLE_MAPS_API_KEY}`;
}

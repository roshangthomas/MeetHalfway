import { logger } from '../utils/logger';

/**
 * Returns the trimmed key, or '' when it is missing. A missing key is logged
 * (not thrown) so the app still renders and API calls fail with a handled error.
 */
export function readGoogleMapsApiKey(rawValue: string | undefined): string {
    const key = rawValue?.trim() ?? '';
    if (!key) {
        logger.error(
            'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY is not set. Add it to .env locally or to the EAS environment for builds.'
        );
    }
    return key;
}

/**
 * Google Maps Platform API key.
 *
 * Expo inlines EXPO_PUBLIC_* variables at build time only for a static
 * `process.env.EXPO_PUBLIC_…` member expression, so keep this exact form:
 * no destructuring and no computed keys.
 */
export const GOOGLE_MAPS_API_KEY: string = readGoogleMapsApiKey(
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
);

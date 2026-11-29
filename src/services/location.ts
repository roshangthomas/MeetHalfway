import * as Location from 'expo-location';
import { Location as LocationType } from '../types';
import { ERROR_MESSAGES } from '../constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../utils/logger';
import { AppError, isAppError } from '../utils/errors';

export type LocationPermissionStatus = 'granted' | 'denied' | 'limited' | 'pending';

/** A last-known fix older than this, or less accurate than this, is not trusted. */
const LAST_KNOWN_MAX_AGE_MS = 10 * 60 * 1000;
const LAST_KNOWN_REQUIRED_ACCURACY_METERS = 1000;
const DEFAULT_LOCATION_TIMEOUT_MS = 10000;

/** The single AsyncStorage key for the persisted last location. */
const LOCATION_CACHE_KEY = '@meethalfway/lastLocation';
const LOCATION_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

interface CachedLocation extends LocationType {
    timestamp: number;
}

const isCachedLocation = (value: unknown): value is CachedLocation =>
    typeof value === 'object' &&
    value !== null &&
    'latitude' in value &&
    'longitude' in value &&
    'timestamp' in value &&
    typeof value.latitude === 'number' &&
    typeof value.longitude === 'number' &&
    typeof value.timestamp === 'number';

export const checkPreciseLocationPermission = async (): Promise<LocationPermissionStatus> => {
    const { status } = await Location.requestForegroundPermissionsAsync();

    if (status !== 'granted') {
        return 'denied';
    }

    if (Platform.OS === 'android') {
        try {
            const permissions = await Location.getForegroundPermissionsAsync();
            const accuracy = permissions.android?.accuracy;

            if (accuracy && accuracy !== 'fine') {
                return 'limited';
            }
        } catch (error) {
            logger.error('Error checking precise location permission:', error);
            return 'limited';
        }
    }

    return 'granted';
};

/** The OS's cached fix, only if it is recent and accurate enough to search from. */
export const getLastKnownLocation = async (): Promise<LocationType | null> => {
    try {
        const lastKnown = await Location.getLastKnownPositionAsync({
            maxAge: LAST_KNOWN_MAX_AGE_MS,
            requiredAccuracy: LAST_KNOWN_REQUIRED_ACCURACY_METERS,
        });
        if (lastKnown) {
            return {
                latitude: lastKnown.coords.latitude,
                longitude: lastKnown.coords.longitude,
            };
        }
        return null;
    } catch (error) {
        logger.warn('Could not get last known location:', error);
        return null;
    }
};

export const saveLocationToCache = async (location: LocationType): Promise<void> => {
    try {
        const entry: CachedLocation = { latitude: location.latitude, longitude: location.longitude, timestamp: Date.now() };
        await AsyncStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify(entry));
    } catch (error) {
        logger.warn('Failed to save location to cache:', error);
    }
};

export const getLocationFromCache = async (): Promise<LocationType | null> => {
    try {
        const raw = await AsyncStorage.getItem(LOCATION_CACHE_KEY);
        if (!raw) return null;

        const cached: unknown = JSON.parse(raw);
        if (!isCachedLocation(cached) || Date.now() - cached.timestamp > LOCATION_CACHE_MAX_AGE_MS) {
            return null;
        }
        return { latitude: cached.latitude, longitude: cached.longitude };
    } catch (error) {
        logger.warn('Failed to read location from cache:', error);
        return null;
    }
};

export const getCurrentLocation = async (
    preCheckedPermission?: LocationPermissionStatus,
    preferCached: boolean = false,
    timeoutMs: number = DEFAULT_LOCATION_TIMEOUT_MS
): Promise<LocationType> => {
    const permissionStatus = preCheckedPermission ?? await checkPreciseLocationPermission();

    if (permissionStatus === 'denied') {
        throw new AppError('LOCATION_PERMISSION_DENIED', ERROR_MESSAGES.LOCATION_PERMISSION_DENIED);
    }

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
        if (preferCached) {
            const cachedLocation = await getLastKnownLocation();
            if (cachedLocation) {
                logger.info('Using cached location for faster startup');
                return cachedLocation;
            }
        }

        const isLimitedAndroid = permissionStatus === 'limited' && Platform.OS === 'android';
        const accuracy = isLimitedAndroid ? Location.Accuracy.Low : Location.Accuracy.Balanced;

        if (isLimitedAndroid) {
            logger.warn(ERROR_MESSAGES.LOCATION_PRECISION_LIMITED);
        }

        const timeoutPromise = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
                () => reject(new AppError('TIMEOUT', ERROR_MESSAGES.LOCATION_TIMEOUT)),
                timeoutMs
            );
        });

        const location = await Promise.race([
            Location.getCurrentPositionAsync({ accuracy }),
            timeoutPromise,
        ]);

        const result: LocationType = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
        };

        saveLocationToCache(result).catch(() => {});

        return result;
    } catch (error) {
        if (isAppError(error) && error.message === ERROR_MESSAGES.LOCATION_TIMEOUT) {
            throw error;
        }
        logger.error('Error getting current location:', error);
        throw new AppError('LOCATION_UNAVAILABLE', ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE, { cause: error });
    } finally {
        clearTimeout(timeoutId);
    }
};

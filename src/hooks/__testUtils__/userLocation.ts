// Shared fixtures for the useUserLocation tests. Each test file must still declare the
// jest.mock() calls for 'expo-location', '../../services/location' and '../../utils/settings'.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoLocation from 'expo-location';
import {
    checkPreciseLocationPermission,
    getCurrentLocation,
    getLastKnownLocation,
    getLocationFromCache,
} from '../../services/location';
import { logger } from '../../utils/logger';
import type { Location } from '../../types';

export const MANUAL_LOCATION_KEY = '@meethalfway/manualLocation';
export const OS_CACHED: Location = { latitude: 40.7, longitude: -74.0 };
export const GPS_FIX: Location = { latitude: 40.71, longitude: -74.01 };
export const CHOSEN: Location = { latitude: 34.05, longitude: -118.24 };
export const CHOSEN_ADDRESS = '200 N Spring St, Los Angeles';

export const mockExpoLocation = jest.mocked(ExpoLocation);
export const mockGetCurrentLocation = jest.mocked(getCurrentLocation);
export const mockGetLastKnownLocation = jest.mocked(getLastKnownLocation);
export const mockGetLocationFromCache = jest.mocked(getLocationFromCache);
export const mockRequestPermission = jest.mocked(checkPreciseLocationPermission);

export type PermissionResponse = Awaited<ReturnType<typeof ExpoLocation.getForegroundPermissionsAsync>>;

export function permission(status: ExpoLocation.PermissionStatus, canAskAgain = true): PermissionResponse {
    return { status, granted: status === ExpoLocation.PermissionStatus.GRANTED, canAskAgain, expires: 'never' };
}

export function deferred<T>() {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>((res) => {
        resolve = res;
    });
    return { promise, resolve };
}

/** Stores a manually entered location as an earlier session would have. */
export async function rememberManualLocation(location: Location, address: string, suppressPrompt: boolean) {
    await AsyncStorage.setItem(MANUAL_LOCATION_KEY, JSON.stringify({ ...location, address, suppressPrompt }));
}

/** Default world: services on, permission granted, no cached fix, GPS returns GPS_FIX. */
export async function resetLocationWorld() {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    await AsyncStorage.clear();
    mockExpoLocation.hasServicesEnabledAsync.mockResolvedValue(true);
    mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(ExpoLocation.PermissionStatus.GRANTED));
    mockRequestPermission.mockResolvedValue('granted');
    mockGetLastKnownLocation.mockResolvedValue(null);
    mockGetLocationFromCache.mockResolvedValue(null);
    mockGetCurrentLocation.mockResolvedValue(GPS_FIX);
}

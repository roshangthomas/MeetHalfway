import { Alert, AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoLocation from 'expo-location';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useUserLocation } from '../useUserLocation';
import {
    checkPreciseLocationPermission,
    getCurrentLocation,
    getLastKnownLocation,
    getLocationFromCache,
} from '../../services/location';
import { ERROR_MESSAGES } from '../../constants';
import { AppError } from '../../utils/errors';
import { logger } from '../../utils/logger';
import type { Location } from '../../types';

jest.mock('expo-location', () => ({
    PermissionStatus: { GRANTED: 'granted', UNDETERMINED: 'undetermined', DENIED: 'denied' },
    getForegroundPermissionsAsync: jest.fn(),
    requestForegroundPermissionsAsync: jest.fn(),
    hasServicesEnabledAsync: jest.fn(),
}));
jest.mock('../../services/location', () => ({
    checkPreciseLocationPermission: jest.fn(),
    getCurrentLocation: jest.fn(),
    getLastKnownLocation: jest.fn(),
    getLocationFromCache: jest.fn(),
    saveLocationToCache: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../utils/settings', () => ({
    openLocationSettings: jest.fn(() => Promise.resolve()),
    openDeviceLocationSettings: jest.fn(() => Promise.resolve()),
}));

const MANUAL_LOCATION_KEY = '@meethalfway/manualLocation';
const OS_CACHED: Location = { latitude: 40.7, longitude: -74.0 };
const GPS_FIX: Location = { latitude: 40.71, longitude: -74.01 };
const CHOSEN: Location = { latitude: 34.05, longitude: -118.24 };
const CHOSEN_ADDRESS = '200 N Spring St, Los Angeles';

const mockExpoLocation = jest.mocked(ExpoLocation);
const mockGetCurrentLocation = jest.mocked(getCurrentLocation);
const mockGetLastKnownLocation = jest.mocked(getLastKnownLocation);
const mockGetLocationFromCache = jest.mocked(getLocationFromCache);
const mockRequestPermission = jest.mocked(checkPreciseLocationPermission);
const { PermissionStatus } = ExpoLocation;

type PermissionResponse = Awaited<ReturnType<typeof ExpoLocation.getForegroundPermissionsAsync>>;

function permission(status: ExpoLocation.PermissionStatus, canAskAgain = true): PermissionResponse {
    return { status, granted: status === PermissionStatus.GRANTED, canAskAgain, expires: 'never' };
}

function deferred<T>() {
    let resolve: (value: T) => void = () => undefined;
    let reject: (reason: unknown) => void = () => undefined;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

async function rememberManualLocation(location: Location, address: string) {
    await AsyncStorage.setItem(MANUAL_LOCATION_KEY, JSON.stringify({ ...location, address }));
}

beforeEach(async () => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    jest.spyOn(logger, 'info').mockImplementation(() => undefined);
    await AsyncStorage.clear();
    mockExpoLocation.hasServicesEnabledAsync.mockResolvedValue(true);
    mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.GRANTED));
    mockRequestPermission.mockResolvedValue('granted');
    mockGetLastKnownLocation.mockResolvedValue(null);
    mockGetLocationFromCache.mockResolvedValue(null);
    mockGetCurrentLocation.mockResolvedValue(GPS_FIX);
});

describe('useUserLocation', () => {
    it('should show the OS cached location first and then the fresh fix', async () => {
        mockGetLastKnownLocation.mockResolvedValue(OS_CACHED);
        const freshFix = deferred<Location>();
        mockGetCurrentLocation.mockReturnValueOnce(freshFix.promise);

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(result.current.location).toEqual(OS_CACHED);
        expect(result.current.address).toBeNull();
        await act(async () => freshFix.resolve(GPS_FIX));
        expect(result.current.location).toEqual(GPS_FIX);
    });

    it('should ignore a late GPS fix after the user chose a location', async () => {
        const quickFix = deferred<Location>();
        mockGetCurrentLocation.mockReturnValueOnce(quickFix.promise);
        const { result } = await renderHook(() => useUserLocation());
        await waitFor(() => expect(mockGetCurrentLocation).toHaveBeenCalled());

        await act(async () => result.current.setUserLocation(CHOSEN, CHOSEN_ADDRESS));
        await act(async () => quickFix.resolve(GPS_FIX));

        expect(result.current.status).toBe('ready');
        expect(result.current.location).toEqual(CHOSEN);
        expect(result.current.address).toBe(CHOSEN_ADDRESS);
    });

    it('should ignore a late background refresh after the user chose a location', async () => {
        mockGetLastKnownLocation.mockResolvedValue(OS_CACHED);
        const backgroundFix = deferred<Location>();
        mockGetCurrentLocation.mockReturnValueOnce(backgroundFix.promise);
        const { result } = await renderHook(() => useUserLocation());
        await waitFor(() => expect(result.current.location).toEqual(OS_CACHED));

        await act(async () => result.current.setUserLocation(CHOSEN, CHOSEN_ADDRESS));
        await act(async () => backgroundFix.resolve(GPS_FIX));

        expect(result.current.location).toEqual(CHOSEN);
    });

    it('should become unavailable instead of loading forever when every source fails', async () => {
        mockGetCurrentLocation.mockRejectedValue(new AppError('TIMEOUT', ERROR_MESSAGES.LOCATION_TIMEOUT));

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('unavailable'));
        expect(result.current.location).toBeNull();
        expect(result.current.error).toBe(ERROR_MESSAGES.LOCATION_TIMEOUT);
    });

    it('should not claim a fallback location in the timeout message', () => {
        expect(ERROR_MESSAGES.LOCATION_TIMEOUT).not.toMatch(/last known/i);
    });

    it('should show a generic message when an unexpected error makes the location unavailable', async () => {
        mockGetCurrentLocation.mockRejectedValue(new Error('kCLErrorDomain error 0'));

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('unavailable'));
        expect(result.current.error).toBe(ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE);
    });

    it('should detect again when retried after becoming unavailable', async () => {
        mockGetCurrentLocation.mockRejectedValueOnce(new Error('timeout')).mockRejectedValueOnce(new Error('timeout'));
        const { result } = await renderHook(() => useUserLocation());
        await waitFor(() => expect(result.current.status).toBe('unavailable'));

        await act(async () => result.current.retry());

        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(result.current.location).toEqual(GPS_FIX);
        expect(result.current.error).toBeNull();
    });

    it('should use the remembered manual location without asking again when permission is denied', async () => {
        await rememberManualLocation(CHOSEN, CHOSEN_ADDRESS);
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED));

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(result.current.location).toEqual(CHOSEN);
        expect(result.current.address).toBe(CHOSEN_ADDRESS);
        expect(mockRequestPermission).not.toHaveBeenCalled();
        expect(mockGetCurrentLocation).not.toHaveBeenCalled();
    });

    it('should report denied when permission is denied and no manual location is remembered', async () => {
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED, false));

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('denied'));
        expect(result.current.permissionStatus).toBe('denied');
        expect(mockRequestPermission).not.toHaveBeenCalled();
    });

    it('should ask for permission when the user has never been asked', async () => {
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.UNDETERMINED));

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(mockRequestPermission).toHaveBeenCalledTimes(1);
        expect(result.current.permissionStatus).toBe('granted');
    });

    it('should report denied without prompting when location services are off', async () => {
        mockExpoLocation.hasServicesEnabledAsync.mockResolvedValue(false);

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('denied'));
        expect(mockRequestPermission).not.toHaveBeenCalled();
        expect(mockGetCurrentLocation).not.toHaveBeenCalled();
    });

    it('should use the remembered manual location when location services are off', async () => {
        await rememberManualLocation(CHOSEN, CHOSEN_ADDRESS);
        mockExpoLocation.hasServicesEnabledAsync.mockResolvedValue(false);

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(result.current.address).toBe(CHOSEN_ADDRESS);
    });

    it('should carry on detecting when the services check itself fails', async () => {
        mockExpoLocation.hasServicesEnabledAsync.mockRejectedValue(new Error('native module missing'));

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(result.current.location).toEqual(GPS_FIX);
    });

    it('should remember a chosen address so a denied user is not asked to retype it next launch', async () => {
        const firstLaunch = await renderHook(() => useUserLocation());
        await waitFor(() => expect(firstLaunch.result.current.status).toBe('ready'));
        await act(async () => firstLaunch.result.current.setUserLocation(CHOSEN, CHOSEN_ADDRESS));
        await firstLaunch.unmount();
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED));

        const { result } = await renderHook(() => useUserLocation());

        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(result.current.location).toEqual(CHOSEN);
        expect(result.current.address).toBe(CHOSEN_ADDRESS);
    });

    it('should not remember a chosen device location as a manual address', async () => {
        const { result } = await renderHook(() => useUserLocation());
        await waitFor(() => expect(result.current.status).toBe('ready'));

        await act(async () => result.current.setUserLocation(CHOSEN, null));

        expect(result.current.location).toEqual(CHOSEN);
        expect(result.current.address).toBeNull();
        expect(await AsyncStorage.getItem(MANUAL_LOCATION_KEY)).toBeNull();
    });

    it('should not report denied when the user chose a location while permission was being checked', async () => {
        const permissionRead = deferred<PermissionResponse>();
        mockExpoLocation.getForegroundPermissionsAsync.mockReturnValueOnce(permissionRead.promise);
        const { result } = await renderHook(() => useUserLocation());
        await waitFor(() => expect(mockExpoLocation.getForegroundPermissionsAsync).toHaveBeenCalled());

        await act(async () => result.current.setUserLocation(CHOSEN, CHOSEN_ADDRESS));
        await act(async () => permissionRead.resolve(permission(PermissionStatus.DENIED, false)));

        expect(result.current.status).toBe('ready');
        expect(result.current.location).toEqual(CHOSEN);
    });

    describe('requestPreciseLocation', () => {
        async function grantPreciseLocation(alert: jest.SpyInstance, listener: () => ((state: AppStateStatus) => void) | null) {
            const buttons = alert.mock.calls[0][2] as { onPress?: () => void }[];
            buttons.find((button) => button.onPress)?.onPress?.();
            await act(async () => listener()?.('active'));
        }

        function setUpPreciseLocationReturn() {
            const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
            let captured: ((state: AppStateStatus) => void) | null = null;
            jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
                captured = listener;
                return { remove: jest.fn() };
            });
            return { alert, listener: () => captured };
        }

        it('should update the device location once precise location is granted', async () => {
            const { alert, listener } = setUpPreciseLocationReturn();
            mockGetLastKnownLocation.mockResolvedValue(OS_CACHED);
            mockGetCurrentLocation.mockResolvedValueOnce(OS_CACHED).mockResolvedValueOnce(GPS_FIX);
            const { result } = await renderHook(() => useUserLocation());
            await waitFor(() => expect(result.current.status).toBe('ready'));

            await act(async () => result.current.requestPreciseLocation());
            await grantPreciseLocation(alert, listener);

            expect(result.current.location).toEqual(GPS_FIX);
            expect(result.current.address).toBeNull();
        });

        it('should keep a chosen address when the precise fix arrives later', async () => {
            const { alert, listener } = setUpPreciseLocationReturn();
            const { result } = await renderHook(() => useUserLocation());
            await waitFor(() => expect(result.current.status).toBe('ready'));

            await act(async () => result.current.requestPreciseLocation());
            await act(async () => result.current.setUserLocation(CHOSEN, CHOSEN_ADDRESS));
            await grantPreciseLocation(alert, listener);

            expect(result.current.location).toEqual(CHOSEN);
            expect(result.current.address).toBe(CHOSEN_ADDRESS);
        });
    });
});

import { Alert, AppState, AppStateStatus, Platform } from 'react-native';
import * as ExpoLocation from 'expo-location';
import { act, renderHook } from '@testing-library/react-native';
import {
    areLocationServicesEnabled,
    readLocationPermission,
    useLocationPermission,
} from '../useLocationPermission';
import { getCurrentLocation } from '../../services/location';
import { openDeviceLocationSettings, openLocationSettings } from '../../utils/settings';
import { logger } from '../../utils/logger';

jest.mock('expo-location', () => ({
    PermissionStatus: { GRANTED: 'granted', UNDETERMINED: 'undetermined', DENIED: 'denied' },
    getForegroundPermissionsAsync: jest.fn(),
    requestForegroundPermissionsAsync: jest.fn(),
    hasServicesEnabledAsync: jest.fn(),
}));
jest.mock('../../services/location', () => ({
    checkPreciseLocationPermission: jest.fn(),
    getCurrentLocation: jest.fn(),
}));
jest.mock('../../utils/settings', () => ({
    openLocationSettings: jest.fn(() => Promise.resolve()),
    openDeviceLocationSettings: jest.fn(() => Promise.resolve()),
}));

const mockExpoLocation = jest.mocked(ExpoLocation);
const mockGetCurrentLocation = jest.mocked(getCurrentLocation);
const PRECISE_FIX = { latitude: 40.7128, longitude: -74.006 };

type PermissionResponse = Awaited<ReturnType<typeof ExpoLocation.getForegroundPermissionsAsync>>;

const { PermissionStatus } = ExpoLocation;

function permission(status: ExpoLocation.PermissionStatus, extra: Partial<PermissionResponse> = {}): PermissionResponse {
    return {
        status,
        granted: status === PermissionStatus.GRANTED,
        canAskAgain: true,
        expires: 'never',
        ...extra,
    };
}

/** Captures the AppState listener the hook registers and the subscription it returns. */
function captureAppStateListener() {
    const subscription = { remove: jest.fn() };
    const captured: { listener: ((state: AppStateStatus) => void) | null } = { listener: null };
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
        captured.listener = listener;
        return subscription;
    });
    return { subscription, captured };
}

/** Presses "Open Settings" in the precise-location alert. */
function pressOpenSettingsInAlert(alert: jest.SpyInstance) {
    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    const openSettings = buttons.find((button) => button.onPress);
    openSettings?.onPress?.();
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
});

describe('useLocationPermission', () => {
    it('should remove the AppState subscription when the component unmounts', async () => {
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
        const { subscription } = captureAppStateListener();
        const { result, unmount } = await renderHook(() => useLocationPermission());

        await act(async () => result.current.promptForPreciseLocation(jest.fn()));
        pressOpenSettingsInAlert(alert);
        await unmount();

        expect(subscription.remove).toHaveBeenCalled();
    });

    it('should re-check permission without requesting it again when the app returns to the foreground', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
        const { captured } = captureAppStateListener();
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(
            permission(PermissionStatus.GRANTED, { android: { accuracy: 'fine' } })
        );
        mockGetCurrentLocation.mockResolvedValue(PRECISE_FIX);
        const onLocationUpdated = jest.fn();
        const { result } = await renderHook(() => useLocationPermission());

        await act(async () => result.current.promptForPreciseLocation(onLocationUpdated));
        pressOpenSettingsInAlert(alert);
        await act(async () => captured.listener?.('active'));

        expect(mockExpoLocation.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
        expect(result.current.permissionStatus).toBe('granted');
        expect(mockGetCurrentLocation).toHaveBeenCalledWith('granted');
        expect(onLocationUpdated).toHaveBeenCalledWith(PRECISE_FIX);
    });

    it('should open device location settings when location services are off', async () => {
        mockExpoLocation.hasServicesEnabledAsync.mockResolvedValue(false);
        const { result } = await renderHook(() => useLocationPermission());

        await act(async () => result.current.openSettings());

        expect(openDeviceLocationSettings).toHaveBeenCalled();
        expect(openLocationSettings).not.toHaveBeenCalled();
    });

    it('should open the app settings when location services are on', async () => {
        mockExpoLocation.hasServicesEnabledAsync.mockResolvedValue(true);
        const { result } = await renderHook(() => useLocationPermission());

        await act(async () => result.current.openSettings());

        expect(openLocationSettings).toHaveBeenCalled();
        expect(openDeviceLocationSettings).not.toHaveBeenCalled();
    });
});

describe('areLocationServicesEnabled', () => {
    it('should assume services are on when the check itself fails', async () => {
        jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
        mockExpoLocation.hasServicesEnabledAsync.mockRejectedValue(new Error('Unavailable'));

        await expect(areLocationServicesEnabled()).resolves.toBe(true);
    });
});

describe('readLocationPermission', () => {
    it('should report approximate-only Android permission as limited', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(
            permission(PermissionStatus.GRANTED, { android: { accuracy: 'coarse' } })
        );

        await expect(readLocationPermission()).resolves.toEqual({ status: 'limited', canAskAgain: true });
    });

    it('should report a permission that was never asked as pending', async () => {
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.UNDETERMINED));

        await expect(readLocationPermission()).resolves.toEqual({ status: 'pending', canAskAgain: true });
    });

    it('should report denial and whether the system will ask again', async () => {
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED, { canAskAgain: false }));

        await expect(readLocationPermission()).resolves.toEqual({ status: 'denied', canAskAgain: false });
        expect(mockExpoLocation.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    });
});

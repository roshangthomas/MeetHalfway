import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoLocation from 'expo-location';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useUserLocation } from '../useUserLocation';
import {
    CHOSEN,
    CHOSEN_ADDRESS,
    GPS_FIX,
    MANUAL_LOCATION_KEY,
    mockExpoLocation,
    mockGetCurrentLocation,
    mockRequestPermission,
    permission,
    rememberManualLocation,
    resetLocationWorld,
} from '../__testUtils__/userLocation';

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

const { PermissionStatus } = ExpoLocation;

/** Lets the hook finish writing (or clearing) the remembered address. */
async function flushPersistence() {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

async function readRemembered(): Promise<unknown> {
    const raw = await AsyncStorage.getItem(MANUAL_LOCATION_KEY);
    return raw ? JSON.parse(raw) : null;
}

async function launch() {
    const hook = await renderHook(() => useUserLocation());
    await waitFor(() => expect(hook.result.current.status).not.toBe('loading'));
    return hook;
}

beforeEach(resetLocationWorld);

describe('useUserLocation remembered address', () => {
    it('should apply an address chosen while permission was denied without prompting on the next launch', async () => {
        // LocationPermission's manual entry: permission is denied when the address is chosen.
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED, false));
        const firstLaunch = await launch();
        await act(async () => firstLaunch.result.current.setUserLocation(CHOSEN, CHOSEN_ADDRESS));
        await flushPersistence();
        await firstLaunch.unmount();
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED, true));

        const { result } = await launch();

        expect(mockRequestPermission).not.toHaveBeenCalled();
        expect(result.current.status).toBe('ready');
        expect(result.current.location).toEqual(CHOSEN);
        expect(result.current.address).toBe(CHOSEN_ADDRESS);
    });

    it('should prompt again when a granted user typed an address and the one-time grant then expired', async () => {
        const firstLaunch = await launch();
        await act(async () => firstLaunch.result.current.setUserLocation(CHOSEN, CHOSEN_ADDRESS));
        await flushPersistence();
        await firstLaunch.unmount();
        // Android "Only this time" expired: denied, but the system may still ask.
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED, true));
        mockRequestPermission.mockResolvedValue('granted');

        const { result } = await launch();

        expect(mockRequestPermission).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(result.current.location).toEqual(GPS_FIX));
        expect(result.current.address).toBeNull();
    });

    it('should forget the remembered address when the user switches back to their current location', async () => {
        await rememberManualLocation(CHOSEN, CHOSEN_ADDRESS, true);
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED, true));
        const firstLaunch = await launch();
        expect(firstLaunch.result.current.address).toBe(CHOSEN_ADDRESS);

        await act(async () => firstLaunch.result.current.setUserLocation(GPS_FIX, null));
        await flushPersistence();

        expect(await readRemembered()).toBeNull();
        await firstLaunch.unmount();
        mockRequestPermission.mockResolvedValue('denied');
        const { result } = await launch();
        expect(mockRequestPermission).toHaveBeenCalledTimes(1);
        expect(result.current.status).toBe('denied');
    });

    it('should forget the remembered address once permission is granted', async () => {
        await rememberManualLocation(CHOSEN, CHOSEN_ADDRESS, true);

        const { result } = await launch();

        await waitFor(() => expect(result.current.location).toEqual(GPS_FIX));
        await flushPersistence();
        expect(await readRemembered()).toBeNull();
    });

    it('should still prompt, then fall back, for an address entered while only location services were off', async () => {
        await rememberManualLocation(CHOSEN, CHOSEN_ADDRESS, false);
        mockExpoLocation.getForegroundPermissionsAsync.mockResolvedValue(permission(PermissionStatus.DENIED, true));
        mockRequestPermission.mockResolvedValue('denied');

        const { result } = await launch();

        expect(mockRequestPermission).toHaveBeenCalledTimes(1);
        expect(result.current.status).toBe('ready');
        expect(result.current.address).toBe(CHOSEN_ADDRESS);
    });

    it('should use the remembered address when location services are off', async () => {
        await rememberManualLocation(CHOSEN, CHOSEN_ADDRESS, false);
        mockExpoLocation.hasServicesEnabledAsync.mockResolvedValue(false);

        const { result } = await launch();

        expect(result.current.status).toBe('ready');
        expect(result.current.address).toBe(CHOSEN_ADDRESS);
        expect(mockGetCurrentLocation).not.toHaveBeenCalled();
    });

    it('should remember an address chosen while location services are off without suppressing prompts', async () => {
        mockExpoLocation.hasServicesEnabledAsync.mockResolvedValue(false);
        const { result } = await launch();

        await act(async () => result.current.setUserLocation(CHOSEN, CHOSEN_ADDRESS));
        await flushPersistence();

        expect(await readRemembered()).toEqual({ ...CHOSEN, address: CHOSEN_ADDRESS, suppressPrompt: false });
    });

    it('should not remember a chosen device location as a manual address', async () => {
        const { result } = await launch();

        await act(async () => result.current.setUserLocation(CHOSEN, null));
        await flushPersistence();

        expect(result.current.location).toEqual(CHOSEN);
        expect(result.current.address).toBeNull();
        expect(await readRemembered()).toBeNull();
    });
});

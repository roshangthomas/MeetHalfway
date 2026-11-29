import { useState, useCallback, useEffect, useRef } from 'react';
import { Alert, AppState, AppStateStatus, Platform } from 'react-native';
import * as ExpoLocation from 'expo-location';
import { checkPreciseLocationPermission, getCurrentLocation, LocationPermissionStatus } from '../services/location';
import { openLocationSettings, openDeviceLocationSettings, logger } from '../utils';
import { ACTION_LABELS, INFO_MESSAGES } from '../constants';
import { Location } from '../types';

export interface LocationPermissionSnapshot {
    /** `'pending'` means the user has never been asked. */
    status: LocationPermissionStatus;
    /** False when the system will no longer show the permission prompt. */
    canAskAgain: boolean;
}

/** True unless the device reports Location Services as switched off. A failed check counts as on. */
export async function areLocationServicesEnabled(): Promise<boolean> {
    try {
        return await ExpoLocation.hasServicesEnabledAsync();
    } catch (error) {
        logger.warn('Could not check whether location services are enabled:', error);
        return true;
    }
}

/** Reads the current permission without ever showing the system prompt. */
export async function readLocationPermission(): Promise<LocationPermissionSnapshot> {
    const response = await ExpoLocation.getForegroundPermissionsAsync();
    const { canAskAgain } = response;
    if (response.status === ExpoLocation.PermissionStatus.UNDETERMINED) {
        return { status: 'pending', canAskAgain };
    }
    if (response.status !== ExpoLocation.PermissionStatus.GRANTED) {
        return { status: 'denied', canAskAgain };
    }
    const androidAccuracy = response.android?.accuracy;
    if (Platform.OS === 'android' && androidAccuracy && androidAccuracy !== 'fine') {
        return { status: 'limited', canAskAgain };
    }
    return { status: 'granted', canAskAgain };
}

interface UseLocationPermissionReturn {
    permissionStatus: LocationPermissionStatus;
    setPermissionStatus: (status: LocationPermissionStatus) => void;
    /** Requests permission, showing the system prompt when the OS still allows it. */
    checkPermission: () => Promise<LocationPermissionStatus>;
    promptForPreciseLocation: (onLocationUpdated?: (location: Location) => void) => void;
    /** Device location settings when Location Services are off, otherwise the app's settings. */
    openSettings: () => Promise<void>;
}

export const useLocationPermission = (): UseLocationPermissionReturn => {
    const [permissionStatus, setPermissionStatus] = useState<LocationPermissionStatus>('pending');
    const appStateSubscriptionRef = useRef<ReturnType<typeof AppState.addEventListener> | null>(null);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            appStateSubscriptionRef.current?.remove();
            appStateSubscriptionRef.current = null;
        };
    }, []);

    const checkPermission = useCallback(async (): Promise<LocationPermissionStatus> => {
        const status = await checkPreciseLocationPermission();
        setPermissionStatus(status);
        return status;
    }, []);

    const openSettings = useCallback(async () => {
        if (await areLocationServicesEnabled()) {
            await openLocationSettings();
        } else {
            await openDeviceLocationSettings();
        }
    }, []);

    const handleReturnFromSettings = useCallback(async (onLocationUpdated?: (location: Location) => void) => {
        try {
            const { status } = await readLocationPermission();
            if (!isMountedRef.current) return;
            setPermissionStatus(status);

            if (status === 'granted' && onLocationUpdated) {
                const location = await getCurrentLocation(status);
                if (isMountedRef.current) onLocationUpdated(location);
            }
        } catch (error) {
            logger.error('Failed to get updated location:', error);
        }
    }, []);

    const promptForPreciseLocation = useCallback((onLocationUpdated?: (location: Location) => void) => {
        Alert.alert(
            INFO_MESSAGES.PRECISE_LOCATION_TITLE,
            INFO_MESSAGES.PRECISE_LOCATION_BODY,
            [
                { text: ACTION_LABELS.CANCEL, style: 'cancel' },
                {
                    text: ACTION_LABELS.OPEN_SETTINGS,
                    onPress: () => {
                        openLocationSettings();
                        appStateSubscriptionRef.current?.remove();
                        appStateSubscriptionRef.current = AppState.addEventListener(
                            'change',
                            (nextAppState: AppStateStatus) => {
                                if (nextAppState !== 'active') return;
                                appStateSubscriptionRef.current?.remove();
                                appStateSubscriptionRef.current = null;
                                handleReturnFromSettings(onLocationUpdated);
                            }
                        );
                    },
                },
            ]
        );
    }, [handleReturnFromSettings]);

    return {
        permissionStatus,
        setPermissionStatus,
        checkPermission,
        promptForPreciseLocation,
        openSettings,
    };
};

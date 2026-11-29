import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    getCurrentLocation,
    getLastKnownLocation,
    getLocationFromCache,
    LocationPermissionStatus,
} from '../services/location';
import { ERROR_MESSAGES } from '../constants';
import { logger, toUserMessage } from '../utils';
import { Location } from '../types';
import { areLocationServicesEnabled, readLocationPermission, useLocationPermission } from './useLocationPermission';

export type UserLocationStatus = 'loading' | 'ready' | 'unavailable' | 'denied';

export interface UseUserLocationResult {
    /**
     * `loading` while detecting; `ready` once `location` is set; `unavailable` when detection
     * failed (show `error` with retry / manual entry); `denied` when permission is denied or
     * Location Services are off and no manually entered location is remembered.
     */
    status: UserLocationStatus;
    location: Location | null;
    /** The address the user chose, or null when the location came from the device. */
    address: string | null;
    /** User-facing reason when `status` is `unavailable`. */
    error: string | null;
    permissionStatus: LocationPermissionStatus;
    /** Detects the device location again (drops any user-chosen location). */
    retry: () => void;
    /**
     * Applies a location the user chose; later device fixes never replace it. A non-null
     * `address` is remembered so the next launch can use it when location access is unavailable.
     */
    setUserLocation: (location: Location, address: string | null) => void;
    /** Asks for precise location; the fix it produces never replaces a chosen address. */
    requestPreciseLocation: () => void;
}

interface UserLocationState {
    status: UserLocationStatus;
    location: Location | null;
    address: string | null;
    error: string | null;
}

interface ManualLocation {
    location: Location;
    address: string;
}

const MANUAL_LOCATION_KEY = '@meethalfway/manualLocation';
const QUICK_FIX_TIMEOUT_MS = 5000;

const isStoredManualLocation = (value: unknown): value is Location & { address: string } =>
    typeof value === 'object' &&
    value !== null &&
    'latitude' in value &&
    'longitude' in value &&
    'address' in value &&
    typeof value.latitude === 'number' &&
    typeof value.longitude === 'number' &&
    typeof value.address === 'string' &&
    value.address.trim().length > 0;

async function loadManualLocation(): Promise<ManualLocation | null> {
    try {
        const raw = await AsyncStorage.getItem(MANUAL_LOCATION_KEY);
        if (!raw) return null;
        const stored: unknown = JSON.parse(raw);
        if (!isStoredManualLocation(stored)) return null;
        return { location: { latitude: stored.latitude, longitude: stored.longitude }, address: stored.address };
    } catch (error) {
        logger.warn('Failed to read the manually entered location:', error);
        return null;
    }
}

async function saveManualLocation({ location, address }: ManualLocation): Promise<void> {
    try {
        await AsyncStorage.setItem(MANUAL_LOCATION_KEY, JSON.stringify({ ...location, address }));
    } catch (error) {
        logger.warn('Failed to save the manually entered location:', error);
    }
}

async function getQuickFix(permission: LocationPermissionStatus): Promise<Location | null> {
    const cached = (await getLastKnownLocation()) ?? (await getLocationFromCache());
    if (cached) return cached;
    try {
        return await getCurrentLocation(permission, false, QUICK_FIX_TIMEOUT_MS);
    } catch (error) {
        logger.warn('Quick location fix failed:', error);
        return null;
    }
}

const INITIAL_STATE: UserLocationState = { status: 'loading', location: null, address: null, error: null };

/** Detects the user's starting location and keeps a user-chosen location from being overwritten. */
export function useUserLocation(): UseUserLocationResult {
    const [state, setState] = useState<UserLocationState>(INITIAL_STATE);
    const { permissionStatus, setPermissionStatus, checkPermission, promptForPreciseLocation } =
        useLocationPermission();
    // Each detection run gets an id; anything that makes a run obsolete bumps it.
    const runIdRef = useRef(0);
    // Set once the user picks a location: no device result may replace it until retry().
    const hasUserOverrideRef = useRef(false);
    const hasChosenAddressRef = useRef(false);

    const detect = useCallback(async (runId: number) => {
        const isStale = () => runId !== runIdRef.current || hasUserOverrideRef.current;
        const applyManualOrDeny = (manual: ManualLocation | null) => {
            setState(manual
                ? { status: 'ready', location: manual.location, address: manual.address, error: null }
                : { status: 'denied', location: null, address: null, error: null });
        };

        const [servicesEnabled, manual] = await Promise.all([areLocationServicesEnabled(), loadManualLocation()]);
        if (isStale()) return;
        if (!servicesEnabled) {
            applyManualOrDeny(manual);
            return;
        }

        let permission: LocationPermissionStatus = 'denied';
        try {
            const snapshot = await readLocationPermission();
            permission = snapshot.status;
            // A denied user with a remembered address is never prompted again.
            const shouldAsk = permission === 'pending' || (permission === 'denied' && snapshot.canAskAgain && !manual);
            if (shouldAsk && !isStale()) {
                permission = await checkPermission();
            }
        } catch (error) {
            logger.warn('Failed to check location permission:', error);
        }
        if (isStale()) return;
        setPermissionStatus(permission);
        if (permission === 'denied' || permission === 'pending') {
            applyManualOrDeny(manual);
            return;
        }

        const quickFix = await getQuickFix(permission);
        if (isStale()) return;
        if (quickFix) {
            setState({ status: 'ready', location: quickFix, address: null, error: null });
        }

        try {
            const freshFix = await getCurrentLocation(permission, false);
            if (isStale()) return;
            setState({ status: 'ready', location: freshFix, address: null, error: null });
        } catch (error) {
            if (isStale()) return;
            if (quickFix) {
                logger.warn('Background location refresh failed:', error);
                return;
            }
            logger.error('Failed to get user location:', error);
            setState({
                status: 'unavailable',
                location: null,
                address: null,
                error: toUserMessage(error, ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE),
            });
        }
    }, [checkPermission, setPermissionStatus]);

    useEffect(() => {
        runIdRef.current += 1;
        detect(runIdRef.current);
        return () => {
            runIdRef.current += 1;
        };
    }, [detect]);

    const retry = useCallback(() => {
        hasUserOverrideRef.current = false;
        hasChosenAddressRef.current = false;
        runIdRef.current += 1;
        setState((prev) => ({ ...prev, status: 'loading', error: null }));
        detect(runIdRef.current);
    }, [detect]);

    const setUserLocation = useCallback((location: Location, address: string | null) => {
        hasUserOverrideRef.current = true;
        hasChosenAddressRef.current = address !== null;
        runIdRef.current += 1;
        setState({ status: 'ready', location, address, error: null });
        if (address !== null) {
            saveManualLocation({ location, address });
        }
    }, []);

    const requestPreciseLocation = useCallback(() => {
        promptForPreciseLocation((location) => {
            if (hasChosenAddressRef.current) return;
            runIdRef.current += 1;
            setState({ status: 'ready', location, address: null, error: null });
        });
    }, [promptForPreciseLocation]);

    return {
        ...state,
        permissionStatus,
        retry,
        setUserLocation,
        requestPreciseLocation,
    };
}

import { useCallback, useState } from 'react';
import { ERROR_MESSAGES } from '../constants';
import { resolveLocation } from '../services/geocoding';
import type { Location } from '../types';
import type { LocationRequest, LocationRequestFailure } from './useLocationRequest';

const GEOCODING_FAILURE: LocationRequestFailure = {
    fallbackMessage: ERROR_MESSAGES.GEOCODING_FAILED,
    logMessage: 'Failed to geocode user address:',
};

export interface ManualLocationSubmitOptions {
    /** The screen's request state, shared with its other location actions. */
    request: LocationRequest;
    initialAddress?: string;
    /** Called with the resolved location and the address as entered, unless the lookup went stale. */
    onResolved: (location: Location, address: string) => void;
}

export interface ManualLocationSubmit {
    address: string;
    canSubmit: boolean;
    changeAddress: (text: string) => void;
    /** `sessionToken` belongs to the autocomplete session that produced `placeId`. */
    selectPlace: (placeId: string, description: string, sessionToken: string) => void;
    submit: () => Promise<void>;
}

/** State and submit handler for typing (or picking) an address and resolving it to a location. */
export function useManualLocationSubmit({
    request,
    initialAddress = '',
    onResolved,
}: ManualLocationSubmitOptions): ManualLocationSubmit {
    const [address, setAddress] = useState(initialAddress);
    const [placeId, setPlaceId] = useState<string | null>(null);
    const [sessionToken, setSessionToken] = useState<string | null>(null);
    const { isLoading, run, setError } = request;

    const changeAddress = useCallback((text: string) => {
        setAddress(text);
        // Typed text no longer names the picked place; the session continues until a lookup ends it.
        setPlaceId(null);
    }, []);

    const selectPlace = useCallback((selectedPlaceId: string, description: string, token: string) => {
        setPlaceId(selectedPlaceId);
        setSessionToken(token);
        setAddress(description);
    }, []);

    const submit = useCallback(async () => {
        if (!address.trim()) {
            setError(ERROR_MESSAGES.ENTER_YOUR_LOCATION);
            return;
        }
        setError(null);
        await run(async (isCurrent) => {
            const location = await resolveLocation(address, placeId, sessionToken);
            setSessionToken(null); // the lookup ended this autocomplete session
            if (!isCurrent()) return;
            onResolved(location, address);
        }, GEOCODING_FAILURE);
    }, [address, placeId, sessionToken, run, setError, onResolved]);

    return { address, canSubmit: address.length > 0 && !isLoading, changeAddress, selectPlace, submit };
}

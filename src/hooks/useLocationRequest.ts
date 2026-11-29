import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { logger, toUserMessage } from '../utils';

export interface LocationRequestFailure {
    /** Shown when the error carries no app message of its own. */
    fallbackMessage: string;
    logMessage: string;
}

/** Tells a running task whether it is still the screen's latest request. */
export type IsCurrentRequest = () => boolean;

export interface LocationRequest {
    isLoading: boolean;
    /** User-facing message for the last failure (or validation problem); null when there is none. */
    error: string | null;
    setError: (message: string | null) => void;
    /**
     * Runs `task` as the screen's latest location request: shows the loading state, turns a
     * failure into a user-facing message, and makes earlier requests stale. A task must check
     * `isCurrent()` after each await and stop when it returns false.
     */
    run: (task: (isCurrent: IsCurrentRequest) => Promise<void>, failure: LocationRequestFailure) => Promise<void>;
}

/**
 * The one location request a screen has in flight (an address lookup or a device fix), with
 * its loading and error state. Starting another request, or the screen losing focus, makes
 * the running one stale, so a result that arrives afterwards never updates or navigates.
 */
export function useLocationRequest(): LocationRequest {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const requestIdRef = useRef(0);

    useFocusEffect(
        useCallback(
            () => () => {
                requestIdRef.current += 1;
            },
            []
        )
    );

    const run = useCallback<LocationRequest['run']>(async (task, failure) => {
        requestIdRef.current += 1;
        const requestId = requestIdRef.current;
        const isCurrent = () => requestId === requestIdRef.current;
        setIsLoading(true);
        try {
            await task(isCurrent);
        } catch (err) {
            if (!isCurrent()) return;
            logger.error(failure.logMessage, err);
            setError(toUserMessage(err, failure.fallbackMessage));
        } finally {
            setIsLoading(false);
        }
    }, []);

    return useMemo(() => ({ isLoading, error, setError, run }), [isLoading, error, run]);
}

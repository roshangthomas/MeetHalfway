import { useCallback, useEffect, useRef, useState } from 'react';
import { ERROR_MESSAGES } from '../constants/messages';
import {
    MeetingSearchInput,
    MeetingSearchResult,
    SearchProgress,
    searchMeetingPlaces,
} from '../services/meetingSearch';
import { toUserMessage } from '../utils/errors';

interface MeetingSearch {
    isSearching: boolean;
    /**
     * Starts a search, aborting any search still running. Resolves to the result, or to null
     * when this search was cancelled or replaced — callers must then do nothing.
     */
    search: (input: MeetingSearchInput, onProgress?: (progress: SearchProgress) => void) => Promise<MeetingSearchResult | null>;
    /** Aborts the running search; its result will resolve to null. */
    cancel: () => void;
}

/** Owns the AbortController for meeting searches so stale work never reaches the UI. */
export function useMeetingSearch(): MeetingSearch {
    const controllerRef = useRef<AbortController | null>(null);
    const [isSearching, setIsSearching] = useState(false);

    useEffect(() => () => controllerRef.current?.abort(), []);

    const cancel = useCallback(() => {
        controllerRef.current?.abort();
        controllerRef.current = null;
        setIsSearching(false);
    }, []);

    const search = useCallback<MeetingSearch['search']>(async (input, onProgress) => {
        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;
        setIsSearching(true);

        let result: MeetingSearchResult;
        try {
            result = await searchMeetingPlaces(input, { signal: controller.signal, onProgress });
        } catch (error) {
            result = { kind: 'error', message: toUserMessage(error, ERROR_MESSAGES.RESTAURANT_SEARCH_FAILED) };
        }

        if (controllerRef.current !== controller || controller.signal.aborted) {
            return null;
        }
        controllerRef.current = null;
        setIsSearching(false);
        return result;
    }, []);

    return { isSearching, search, cancel };
}

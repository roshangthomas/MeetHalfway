import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { MAX_RESULTS } from '../constants';
import { getPlacePredictions } from '../services/autocomplete';
import type { Location } from '../types';
import type { PlacePrediction } from '../types/api';
import { generateSessionToken, logger } from '../utils';
import { useDebounce } from './useDebounce';

export const AUTOCOMPLETE_DEBOUNCE_MS = 300;
/** Shorter text clears the suggestions instead of searching. */
export const MIN_QUERY_LENGTH = 3;

/**
 * `idle`: nothing searched (or cleared). `loading`: the latest typed text has not been
 * answered yet; earlier suggestions stay visible meanwhile. `done` / `error`: the latest
 * typed text was answered.
 */
export type AutocompleteStatus = 'idle' | 'loading' | 'done' | 'error';

/** Text the user typed. A new object per keystroke, so retyping the same text still searches. */
interface Query {
    text: string;
}

export interface PlaceAutocomplete {
    predictions: PlacePrediction[];
    status: AutocompleteStatus;
    /** Text of the last answered search, for "No matches for …". */
    searchedText: string | null;
    /** Why the last search failed; null unless `status` is `error`. */
    error: unknown;
    /** Searches text the user typed. Values set by the app must not come through here. */
    search: (text: string) => void;
    /** Drops the suggestions and ignores any request still in flight. */
    clear: () => void;
    /** Returns the token that the picked place's lookup must send, and starts a new session. */
    completeSession: () => string;
}

/**
 * Places autocomplete for one address field: debounced, biased towards `userLocation`,
 * and safe against responses that arrive after newer typing, a selection, or unmount.
 */
export function usePlaceAutocomplete(userLocation: Location | null | undefined): PlaceAutocomplete {
    const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
    const [status, setStatus] = useState<AutocompleteStatus>('idle');
    const [searchedText, setSearchedText] = useState<string | null>(null);
    const [error, setError] = useState<unknown>(null);
    const [query, setQuery] = useState<Query | null>(null);
    const debouncedQuery = useDebounce(query, AUTOCOMPLETE_DEBOUNCE_MS);
    const sessionTokenRef = useRef(generateSessionToken());
    const latestTextRef = useRef<string | null>(null);
    // Bumped whenever earlier requests become stale (new request, clear, unmount).
    const requestIdRef = useRef(0);
    const abortRef = useRef<AbortController | null>(null);

    const cancelInFlight = useCallback(() => {
        requestIdRef.current += 1;
        abortRef.current?.abort();
        abortRef.current = null;
    }, []);

    const clear = useCallback(() => {
        cancelInFlight();
        latestTextRef.current = null;
        setQuery(null);
        setPredictions([]);
        setStatus('idle');
        setSearchedText(null);
        setError(null);
    }, [cancelInFlight]);

    const search = useCallback(
        (text: string) => {
            if (text.trim().length < MIN_QUERY_LENGTH) {
                clear();
                return;
            }
            latestTextRef.current = text;
            setQuery({ text });
            setStatus('loading');
        },
        [clear],
    );

    // Reads the latest userLocation without making it a reason to refetch.
    const fetchPredictions = useEffectEvent(async (text: string) => {
        cancelInFlight();
        const requestId = requestIdRef.current;
        const controller = new AbortController();
        abortRef.current = controller;
        // Text typed after this request keeps the status at loading until its own answer.
        const isLatest = () => text === latestTextRef.current;
        try {
            const results = await getPlacePredictions(text, {
                sessionToken: sessionTokenRef.current,
                bias: userLocation ?? null,
                signal: controller.signal,
            });
            if (requestId !== requestIdRef.current) return;
            setPredictions(results.slice(0, MAX_RESULTS.PREDICTIONS));
            setError(null);
            setSearchedText(text);
            setStatus(isLatest() ? 'done' : 'loading');
        } catch (caught) {
            if (requestId !== requestIdRef.current) return;
            logger.error('Failed to fetch place predictions:', caught);
            setPredictions([]);
            setError(caught);
            setSearchedText(text);
            setStatus(isLatest() ? 'error' : 'loading');
        }
    });

    useEffect(() => {
        if (debouncedQuery) {
            fetchPredictions(debouncedQuery.text);
        }
    }, [debouncedQuery]);

    useEffect(() => cancelInFlight, [cancelInFlight]);

    const completeSession = useCallback(() => {
        const token = sessionTokenRef.current;
        sessionTokenRef.current = generateSessionToken();
        return token;
    }, []);

    return { predictions, status, searchedText, error, search, clear, completeSession };
}

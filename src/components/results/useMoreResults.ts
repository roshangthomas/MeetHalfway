import { useCallback, useEffect, useRef, useState } from 'react';
import { ERROR_MESSAGES, MAX_RESULTS, RESULTS_COPY } from '../../constants';
import { useScreenReaderAnnouncement } from '../../hooks/useScreenReaderAnnouncement';
import { measureVenues } from '../../services/meetingSearch';
import type { Participant, PlaceSummary, Restaurant, TravelMode } from '../../types';
import { isAppError, logger, toUserMessage } from '../../utils';

interface MoreResultsOptions {
    /** The search's first results. */
    restaurants: Restaurant[];
    /** Places the search found but did not measure, nearest the midpoint first. */
    moreVenues?: PlaceSummary[];
    participants: Participant[];
    travelMode: TravelMode;
}

export interface MoreResults {
    /** Every measured place so far, unsorted. */
    restaurants: Restaurant[];
    hasMore: boolean;
    isLoadingMore: boolean;
    /** Why the last "Show more" failed; null once it is tried again. */
    moreError: string | null;
    /** Measures the next few places. Resolves to true when places were added. */
    showMore: () => Promise<boolean>;
}

/** Travel times are billed per place, so places beyond the first few are measured only on request. */
export function useMoreResults({
    restaurants,
    moreVenues = [],
    participants,
    travelMode,
}: MoreResultsOptions): MoreResults {
    const [measured, setMeasured] = useState(restaurants);
    const [remaining, setRemaining] = useState(moreVenues);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [moreError, setMoreError] = useState<string | null>(null);
    const controllerRef = useRef<AbortController | null>(null);

    useEffect(() => () => controllerRef.current?.abort(), []);
    useScreenReaderAnnouncement(
        measured.length > restaurants.length ? RESULTS_COPY.a11yMoreReady(measured.length) : null,
    );

    const showMore = useCallback(async () => {
        // The ref also stops a second tap that lands before the button is disabled.
        if (controllerRef.current || remaining.length === 0) {
            return false;
        }
        const controller = new AbortController();
        controllerRef.current = controller;
        setIsLoadingMore(true);
        setMoreError(null);

        let added: Restaurant[] = [];
        let failure: string | null = null;
        try {
            const next = remaining.slice(0, MAX_RESULTS.PER_BATCH);
            added = await measureVenues(participants, next, travelMode, { signal: controller.signal });
        } catch (error) {
            failure = toUserMessage(error, ERROR_MESSAGES.MORE_PLACES_FAILED);
            if (!controller.signal.aborted) {
                logger.error(`Measuring more places failed: ${isAppError(error) ? error.code : 'UNKNOWN'}`);
            }
        }
        if (controller.signal.aborted) {
            return false;
        }
        controllerRef.current = null;
        setIsLoadingMore(false);
        if (failure !== null) {
            setMoreError(failure);
            return false;
        }
        setMeasured((current) => [...current, ...added]);
        setRemaining((current) => current.slice(MAX_RESULTS.PER_BATCH));
        return true;
    }, [remaining, participants, travelMode]);

    return { restaurants: measured, hasMore: remaining.length > 0, isLoadingMore, moreError, showMore };
}

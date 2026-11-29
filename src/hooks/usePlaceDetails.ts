import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { getPlaceDetails } from '../services/placeDetails';
import { isAppError, isCancellation, logger } from '../utils';
import type { PlaceDetails, Restaurant } from '../types';

export const placeDetailsQueryKey = (placeId: string) => ['placeDetails', placeId] as const;

/**
 * Place Details for the detail screen, with loading, error, one automatic retry, a
 * `refetch` for a Retry button, and cancellation when the screen unmounts.
 *
 * Caching: the API client already caches details for CACHE_TTL.PLACE_DETAILS and never
 * caches failures, and that TTL is what keeps the live open state from outliving the search
 * results. React Query is used here only for request state, so it keeps no copy of its own
 * (`staleTime: 0`, `gcTime: 0`, and `refetchOnMount` overriding the app-wide `false`): each
 * visit asks the client again, which answers from its cache while the entry is fresh.
 */
export function usePlaceDetails(placeId: string): UseQueryResult<PlaceDetails, Error> {
    return useQuery({
        queryKey: placeDetailsQueryKey(placeId),
        queryFn: async ({ signal }) => {
            try {
                return await getPlaceDetails(placeId, signal);
            } catch (error) {
                if (!isCancellation(error)) {
                    logger.error(`Failed to fetch place details: ${isAppError(error) ? error.code : 'UNKNOWN'}`);
                }
                throw error;
            }
        },
        retry: 1,
        staleTime: 0,
        gcTime: 0,
        refetchOnMount: true,
    });
}

/** The search result with the detail-only fields filled in; unchanged until details arrive. */
export function withPlaceDetails(restaurant: Restaurant, details: PlaceDetails | undefined): Restaurant {
    if (!details) {
        return restaurant;
    }
    return {
        ...restaurant,
        phoneNumber: details.phoneNumber,
        openingHours: details.openingHours,
        utcOffsetMinutes: details.utcOffsetMinutes,
        editorialSummary: details.editorialSummary ?? restaurant.editorialSummary ?? null,
        // Fetched after the search and cached no longer than search results, so prefer it;
        // keep the search's value when the details omit it.
        isOpenNow: details.isOpenNow ?? restaurant.isOpenNow,
    };
}

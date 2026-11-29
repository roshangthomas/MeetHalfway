import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { usePlaceDetails, withPlaceDetails } from '../usePlaceDetails';
import { getPlaceDetails } from '../../services/placeDetails';
import { queryClient as appQueryClient } from '../../providers/QueryProvider';
import { AppError } from '../../utils/errors';
import { logger } from '../../utils/logger';
import { ERROR_MESSAGES } from '../../constants';
import type { PlaceDetails, Restaurant } from '../../types';

jest.mock('../../services/placeDetails', () => ({ getPlaceDetails: jest.fn() }));

const mockGetPlaceDetails = jest.mocked(getPlaceDetails);

const DETAILS: PlaceDetails = {
    phoneNumber: '(510) 555-0100',
    openingHours: { weekdayDescriptions: ['Monday: 9:00 AM – 5:00 PM'] },
    isOpenNow: false,
    utcOffsetMinutes: -480,
    editorialSummary: 'Pour-over coffee.',
};

const RESTAURANT: Restaurant = {
    id: 'place-1',
    name: 'Blue Bottle',
    latitude: 37.8,
    longitude: -122.27,
    address: '300 Webster St, Oakland',
    rating: 4.5,
    totalRatings: 120,
    priceLevel: 2,
    types: ['cafe'],
    photoUrls: [],
    isOpenNow: true,
    travel: [],
    maxTimeDifference: null,
    averageTravelTime: null,
    score: 1,
};

const networkError = () => new AppError('NETWORK', ERROR_MESSAGES.NETWORK_ERROR);

let queryClient: QueryClient;

function wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

const renderPlaceDetails = (placeId = 'place-1') => renderHook(() => usePlaceDetails(placeId), { wrapper });

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    // The app's defaults (long staleTime, no refetch on mount), minus the delay before the
    // hook's one retry so tests do not wait a second for it.
    const appDefaults = appQueryClient.getDefaultOptions();
    queryClient = new QueryClient({
        defaultOptions: { ...appDefaults, queries: { ...appDefaults.queries, retryDelay: 0 } },
    });
});

afterEach(() => {
    queryClient.clear();
});

describe('usePlaceDetails', () => {
    it('should return the place details when the lookup succeeds', async () => {
        mockGetPlaceDetails.mockResolvedValue(DETAILS);

        const { result } = await renderPlaceDetails();

        await waitFor(() => expect(result.current.data).toEqual(DETAILS));
        expect(mockGetPlaceDetails).toHaveBeenCalledWith('place-1', expect.any(AbortSignal));
    });

    it('should retry a failed lookup once before reporting the error', async () => {
        mockGetPlaceDetails.mockRejectedValue(networkError());

        const { result } = await renderPlaceDetails();

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(mockGetPlaceDetails).toHaveBeenCalledTimes(2);
        expect(result.current.error).toBeInstanceOf(AppError);
    });

    it('should show the details when the automatic retry succeeds', async () => {
        mockGetPlaceDetails.mockRejectedValueOnce(networkError()).mockResolvedValueOnce(DETAILS);

        const { result } = await renderPlaceDetails();

        await waitFor(() => expect(result.current.data).toEqual(DETAILS));
        expect(result.current.isError).toBe(false);
    });

    it('should load the details when refetched after a failure', async () => {
        mockGetPlaceDetails
            .mockRejectedValueOnce(networkError())
            .mockRejectedValueOnce(networkError())
            .mockResolvedValueOnce(DETAILS);
        const { result } = await renderPlaceDetails();
        await waitFor(() => expect(result.current.isError).toBe(true));

        await act(async () => {
            await result.current.refetch();
        });

        // React Query notifies observers on a timer, so the re-render can trail the refetch.
        await waitFor(() => expect(result.current.data).toEqual(DETAILS));
        expect(result.current.isError).toBe(false);
    });

    it('should log a failed lookup by its error code', async () => {
        mockGetPlaceDetails.mockRejectedValue(networkError());

        const { result } = await renderPlaceDetails();

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(logger.error).toHaveBeenCalledWith('Failed to fetch place details: NETWORK');
    });

    it('should abort the lookup when the screen unmounts', async () => {
        mockGetPlaceDetails.mockReturnValue(new Promise<PlaceDetails>(() => undefined));
        const { unmount } = await renderPlaceDetails();
        await waitFor(() => expect(mockGetPlaceDetails).toHaveBeenCalledTimes(1));
        const signal = mockGetPlaceDetails.mock.calls[0][1];

        await unmount();

        expect(signal?.aborted).toBe(true);
        expect(logger.error).not.toHaveBeenCalled();
    });

    it('should ask the API client again on the next visit instead of keeping its own copy', async () => {
        mockGetPlaceDetails.mockResolvedValue(DETAILS);
        const first = await renderPlaceDetails();
        await waitFor(() => expect(first.result.current.data).toEqual(DETAILS));
        await first.unmount();

        const second = await renderPlaceDetails();

        await waitFor(() => expect(second.result.current.data).toEqual(DETAILS));
        expect(mockGetPlaceDetails).toHaveBeenCalledTimes(2);
    });
});

describe('withPlaceDetails', () => {
    it('should keep the search result unchanged until details arrive', () => {
        expect(withPlaceDetails(RESTAURANT, undefined)).toBe(RESTAURANT);
    });

    it('should add the phone number, hours and UTC offset from the details', () => {
        const merged = withPlaceDetails(RESTAURANT, DETAILS);

        expect(merged.phoneNumber).toBe(DETAILS.phoneNumber);
        expect(merged.openingHours).toEqual(DETAILS.openingHours);
        expect(merged.utcOffsetMinutes).toBe(-480);
    });

    it('should prefer the open state from the details over the search result', () => {
        expect(withPlaceDetails(RESTAURANT, DETAILS).isOpenNow).toBe(false);
    });

    it('should keep the search result open state when the details omit it', () => {
        expect(withPlaceDetails(RESTAURANT, { ...DETAILS, isOpenNow: null }).isOpenNow).toBe(true);
    });

    it('should keep the search result summary when the details have none', () => {
        const restaurant = { ...RESTAURANT, editorialSummary: 'From search.' };

        expect(withPlaceDetails(restaurant, { ...DETAILS, editorialSummary: null }).editorialSummary).toBe('From search.');
    });
});

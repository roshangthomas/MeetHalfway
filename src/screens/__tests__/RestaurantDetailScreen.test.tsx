import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { RestaurantDetailScreen } from '../RestaurantDetailScreen';
import { SavedPlacesProvider } from '../../providers/SavedPlacesProvider';
import { getPlaceDetails } from '../../services/placeDetails';
import { ACTION_LABELS, COLORS, DETAIL_COPY, ERROR_MESSAGES, INFO_MESSAGES, MIN_TOUCH_TARGET } from '../../constants';
import { AppError } from '../../utils/errors';
import { logger } from '../../utils/logger';
import type { Participant, PlaceDetails, Restaurant, RootStackParamList } from '../../types';

const mockActions = {
    openAddress: jest.fn(),
    callRestaurant: jest.fn(),
    shareLocation: jest.fn(() => Promise.resolve()),
    openDirections: jest.fn(),
};

jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));
jest.mock('expo-image', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    return { Image: () => <MockView /> };
});
jest.mock('../../services/placeDetails', () => ({ getPlaceDetails: jest.fn() }));
jest.mock('../../hooks/useRestaurantActions', () => ({ useRestaurantActions: () => mockActions }));

const mockGetPlaceDetails = jest.mocked(getPlaceDetails);
const announce = jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions);

// Monday 30 November 2026, 12:00 in the venue's time zone (UTC-8).
const NOW = new Date('2026-11-30T20:00:00Z');
const VENUE_UTC_OFFSET = -480;
const REAL_TIMERS = [
    'setTimeout',
    'clearTimeout',
    'setInterval',
    'clearInterval',
    'setImmediate',
    'clearImmediate',
    'queueMicrotask',
    'nextTick',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'requestIdleCallback',
    'cancelIdleCallback',
    'hrtime',
    'performance',
] as const;

const WEEK = [
    'Monday: 9:00 AM – 5:00 PM',
    'Tuesday: 9:00 AM – 6:00 PM',
    'Wednesday: 9:00 AM – 7:00 PM',
    'Thursday: 9:00 AM – 8:00 PM',
    'Friday: 9:00 AM – 9:00 PM',
    'Saturday: 10:00 AM – 4:00 PM',
    'Sunday: Closed',
];

const DETAILS: PlaceDetails = {
    phoneNumber: '(510) 555-0100',
    openingHours: { weekdayDescriptions: WEEK },
    isOpenNow: false,
    utcOffsetMinutes: VENUE_UTC_OFFSET,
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
    travel: [
        { minutes: 12, durationText: '12 mins', distanceMeters: 1600, distanceText: '1.0 mi' },
        { minutes: null, durationText: null, distanceMeters: null, distanceText: null },
    ],
    maxTimeDifference: null,
    averageTravelTime: null,
    score: 1,
};

const PARTICIPANTS: Participant[] = [
    { name: 'You', address: 'Oakland, CA', location: { latitude: 37.8, longitude: -122.27 } },
    { name: 'Sam', address: 'Berkeley, CA', location: { latitude: 37.87, longitude: -122.27 } },
];

const networkError = () => new AppError('NETWORK', ERROR_MESSAGES.NETWORK_ERROR);
const never = () => new Promise<PlaceDetails>(() => undefined);

const Stack = createNativeStackNavigator<RootStackParamList>();

async function renderDetail(restaurant: Restaurant = RESTAURANT) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    await render(
        <QueryClientProvider client={queryClient}>
            <SavedPlacesProvider>
                <NavigationContainer>
                    <Stack.Navigator>
                        <Stack.Screen
                            name="RestaurantDetail"
                            component={RestaurantDetailScreen}
                            initialParams={{ restaurant, participants: PARTICIPANTS, travelMode: 'walking' }}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </SavedPlacesProvider>
        </QueryClientProvider>
    );
}

const hoursToggle = () => screen.getByRole('button', { name: DETAIL_COPY.a11yHoursToggle('9:00 AM – 5:00 PM') });

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    // Only the clock is faked; React Query and the navigator keep real timers.
    jest.useFakeTimers({ now: NOW, doNotFake: [...REAL_TIMERS] });
});

afterEach(() => {
    jest.useRealTimers();
});

describe('RestaurantDetailScreen', () => {
    it('should show the loading copy until the details arrive', async () => {
        mockGetPlaceDetails.mockReturnValue(never());

        await renderDetail();

        expect(await screen.findByText(INFO_MESSAGES.LOADING_DETAILS)).toBeOnTheScreen();
    });

    it("should show today's hours in the venue's time zone and the phone number once the details arrive", async () => {
        mockGetPlaceDetails.mockResolvedValue(DETAILS);

        await renderDetail();

        expect(await screen.findByText(DETAIL_COPY.todayHours('9:00 AM – 5:00 PM'))).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: DETAIL_COPY.a11yPhone('(510) 555-0100') })).toBeOnTheScreen();
        expect(screen.queryByText(INFO_MESSAGES.LOADING_DETAILS)).toBeNull();
    });

    it('should expand the week and highlight today when the hours toggle is pressed', async () => {
        mockGetPlaceDetails.mockResolvedValue(DETAILS);
        await renderDetail();
        await screen.findByText(DETAIL_COPY.todayHours('9:00 AM – 5:00 PM'));
        expect(hoursToggle()).toBeCollapsed();

        await fireEvent.press(hoursToggle());

        expect(hoursToggle()).toBeExpanded();
        expect(screen.getByText('Sunday')).toBeOnTheScreen();
        expect(screen.getByLabelText(DETAIL_COPY.a11yTodayHoursRow('Monday', '9:00 AM – 5:00 PM'))).toHaveStyle({
            backgroundColor: COLORS.PRIMARY_LIGHT,
        });
        expect(screen.getByLabelText(DETAIL_COPY.a11yHoursRow('Tuesday', '9:00 AM – 6:00 PM'))).not.toHaveStyle({
            backgroundColor: COLORS.PRIMARY_LIGHT,
        });
    });

    it('should give the hours toggle and the address row at least a 44pt touch target', async () => {
        mockGetPlaceDetails.mockResolvedValue(DETAILS);
        await renderDetail();
        await screen.findByText(DETAIL_COPY.todayHours('9:00 AM – 5:00 PM'));

        expect(hoursToggle()).toHaveStyle({ minHeight: MIN_TOUCH_TARGET });
        expect(screen.getByRole('button', { name: DETAIL_COPY.a11yAddress(RESTAURANT.address ?? '') })).toHaveStyle({
            minHeight: MIN_TOUCH_TARGET,
        });
    });

    it("should compare each person's travel time, reading unknown times as words", async () => {
        mockGetPlaceDetails.mockReturnValue(never());

        await renderDetail();

        expect(screen.getByRole('header', { name: DETAIL_COPY.TRAVEL_COMPARISON })).toBeOnTheScreen();
        expect(screen.getByLabelText(DETAIL_COPY.a11yTravel('You', '12 mins', '1.0 mi'))).toBeOnTheScreen();
        expect(screen.getByLabelText(DETAIL_COPY.a11yTravel('Sam', INFO_MESSAGES.TRAVEL_TIME_UNKNOWN, null))).toBeOnTheScreen();
    });

    it('should run the directions, share and call actions from labelled buttons', async () => {
        mockGetPlaceDetails.mockResolvedValue(DETAILS);
        await renderDetail();

        await fireEvent.press(screen.getByRole('button', { name: DETAIL_COPY.GET_DIRECTIONS }));
        await fireEvent.press(screen.getByRole('button', { name: DETAIL_COPY.share('Blue Bottle') }));
        await fireEvent.press(await screen.findByRole('button', { name: DETAIL_COPY.call('Blue Bottle') }));

        expect(mockActions.openDirections).toHaveBeenCalledTimes(1);
        expect(mockActions.shareLocation).toHaveBeenCalledTimes(1);
        expect(mockActions.callRestaurant).toHaveBeenCalledTimes(1);
    });

    it('should open the address in maps from the address row', async () => {
        mockGetPlaceDetails.mockReturnValue(never());
        await renderDetail();

        await fireEvent.press(screen.getByRole('button', { name: DETAIL_COPY.a11yAddress('300 Webster St, Oakland') }));

        expect(mockActions.openAddress).toHaveBeenCalledTimes(1);
    });

    it('should leave out the call button when the place has no phone number', async () => {
        mockGetPlaceDetails.mockResolvedValue({ ...DETAILS, phoneNumber: null });
        await renderDetail();

        await screen.findByText(DETAIL_COPY.todayHours('9:00 AM – 5:00 PM'));

        expect(screen.queryByRole('button', { name: DETAIL_COPY.call('Blue Bottle') })).toBeNull();
    });

    it("should prefer the details' open state over the search result's", async () => {
        mockGetPlaceDetails.mockResolvedValue({ ...DETAILS, isOpenNow: false });

        await renderDetail({ ...RESTAURANT, isOpenNow: true });

        expect(await screen.findByText(DETAIL_COPY.CLOSED)).toBeOnTheScreen();
        expect(screen.queryByText(DETAIL_COPY.OPEN)).toBeNull();
    });

    it('should show the failure as an announced alert with a Try Again button when the details fail', async () => {
        mockGetPlaceDetails.mockRejectedValue(networkError());

        await renderDetail();

        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent(ERROR_MESSAGES.NETWORK_ERROR);
        expect(alert).toHaveProp('accessibilityLiveRegion', 'polite');
        expect(announce).toHaveBeenCalledWith(ERROR_MESSAGES.NETWORK_ERROR, { queue: true });
        expect(screen.getByRole('button', { name: ACTION_LABELS.TRY_AGAIN })).toBeOnTheScreen();
    });

    it('should keep showing the search result open state when the details fail', async () => {
        mockGetPlaceDetails.mockRejectedValue(networkError());

        await renderDetail({ ...RESTAURANT, isOpenNow: true });

        await screen.findByRole('alert');
        expect(screen.getByText(DETAIL_COPY.OPEN)).toBeOnTheScreen();
    });

    it('should never show a raw error message', async () => {
        mockGetPlaceDetails.mockRejectedValue(new Error('Request failed with status code 403'));

        await renderDetail();

        expect(await screen.findByText(ERROR_MESSAGES.PLACE_DETAILS_FAILED)).toBeOnTheScreen();
        expect(screen.queryByText(/403/)).toBeNull();
    });

    it('should load the details when Try Again is pressed', async () => {
        mockGetPlaceDetails
            .mockRejectedValueOnce(networkError())
            .mockRejectedValueOnce(networkError())
            .mockResolvedValueOnce(DETAILS);
        await renderDetail();

        await fireEvent.press(await screen.findByRole('button', { name: ACTION_LABELS.TRY_AGAIN }));

        expect(await screen.findByText(DETAIL_COPY.todayHours('9:00 AM – 5:00 PM'))).toBeOnTheScreen();
        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
        expect(mockGetPlaceDetails).toHaveBeenCalledTimes(3);
    });
});

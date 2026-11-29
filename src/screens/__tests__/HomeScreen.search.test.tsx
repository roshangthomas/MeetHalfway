import React from 'react';
import { BackHandler, StyleSheet, Text } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { HomeScreen } from '../HomeScreen';
import { searchMeetingPlaces, type MeetingSearchResult, type SearchProgress } from '../../services/meetingSearch';
import type { RootStackParamList } from '../../types';
import { withSafeArea } from '../../test-utils/safeArea';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));
jest.mock('../../services/autocomplete', () => ({ getPlacePredictions: jest.fn(() => Promise.resolve([])) }));
jest.mock('../../services/meetingSearch', () => ({ searchMeetingPlaces: jest.fn() }));
jest.mock('../../hooks/useUserLocation', () => ({
    useUserLocation: () => ({
        status: 'ready',
        location: { latitude: 37.76, longitude: -122.42 },
        address: '2145 Mission St, San Francisco',
        error: null,
        permissionStatus: 'granted',
        retry: jest.fn(),
        setUserLocation: jest.fn(),
        requestPreciseLocation: jest.fn(),
    }),
}));

const mockSearch = jest.mocked(searchMeetingPlaces);

interface PendingSearch {
    signal: AbortSignal | undefined;
    emit: (progress: SearchProgress) => void;
    finish: (result: MeetingSearchResult) => void;
}

/** Makes the next search wait until the test finishes it, capturing its signal and progress callback. */
const holdNextSearch = (): Promise<PendingSearch> =>
    new Promise((captured) => {
        mockSearch.mockImplementationOnce(
            (_input, options) =>
                new Promise<MeetingSearchResult>((resolve) => {
                    captured({
                        signal: options?.signal,
                        emit: (progress) => options?.onProgress?.(progress),
                        finish: resolve,
                    });
                }),
        );
    });

const Stack = createNativeStackNavigator<RootStackParamList>();
const ResultsStub = () => <Text>Results screen</Text>;
const NoResultsStub = ({ route }: NativeStackScreenProps<RootStackParamList, 'NoResults'>) => (
    <Text>{`No results: ${route.params.errorMessage}`}</Text>
);

const navigationRef = createNavigationContainerRef<RootStackParamList>();

const renderHome = () =>
    render(
        withSafeArea(
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator initialRouteName="Home">
                    <Stack.Screen name="Home" component={HomeScreen} />
                    <Stack.Screen name="Results" component={ResultsStub} />
                    <Stack.Screen name="NoResults" component={NoResultsStub} />
                </Stack.Navigator>
            </NavigationContainer>,
        ),
    );

const findButton = () => screen.getByRole('button', { name: 'Find the middle' });
const addressField = (name: string) => screen.getByLabelText(`${name}, Enter location...`);

const enterAddress = async (name: string, address: string) => {
    await fireEvent.changeText(addressField(name), address);
};

beforeEach(() => {
    mockSearch.mockReset();
});

describe('HomeScreen search setup', () => {
    it('should ask where the two of you are meeting', async () => {
        await renderHome();

        expect(await screen.findByText('Where are you two meeting?')).toBeTruthy();
        expect(screen.getByText('2145 Mission St, San Francisco')).toBeTruthy();
    });

    it('should keep Find the middle disabled until every person has an address', async () => {
        await renderHome();
        expect(findButton().props.accessibilityState).toEqual({ disabled: true });

        await enterAddress('Them', 'Lake Merritt, Oakland');
        expect(findButton().props.accessibilityState).toEqual({ disabled: false });

        await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
        expect(screen.getByText('Where are you all meeting?')).toBeTruthy();
        expect(findButton().props.accessibilityState).toEqual({ disabled: true });

        await enterAddress('Person 3', 'Berkeley, CA');
        expect(findButton().props.accessibilityState).toEqual({ disabled: false });
    });

    it('should remove a person and keep the others’ addresses', async () => {
        await renderHome();
        await enterAddress('Them', 'Lake Merritt, Oakland');
        await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
        await enterAddress('Person 3', 'Berkeley, CA');

        await fireEvent.press(screen.getByRole('button', { name: 'Remove Person 2' }));

        expect(addressField('Them').props.value).toBe('Berkeley, CA');
        expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
    });
});

describe('HomeScreen search progress', () => {
    it('should show the progress card over the map and update it from search events', async () => {
        const pending = holdNextSearch();
        await renderHome();
        await enterAddress('Them', 'Lake Merritt, Oakland');

        await fireEvent.press(findButton());
        const search = await pending;

        expect(screen.getByText('Finding the middle')).toBeTruthy();
        expect(screen.getByText('2145 Mission St and Lake Merritt, by car')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Find the middle' })).toBeNull();

        await act(async () => {
            search.emit({ step: 'route', totalDurationMinutes: 31, routeSegments: [] });
            search.emit({ step: 'travelTimes', completed: 12, total: 20 });
        });

        expect(screen.getByLabelText('Route between you, done, 31 min')).toBeTruthy();
        expect(screen.getByLabelText('Checking travel times, in progress, 12 of 20')).toBeTruthy();
    });

    it('should abort the search and hide the progress card on Cancel', async () => {
        const pending = holdNextSearch();
        await renderHome();
        await enterAddress('Them', 'Lake Merritt, Oakland');
        await fireEvent.press(findButton());
        const search = await pending;

        await fireEvent.press(screen.getByRole('button', { name: 'Cancel search' }));

        expect(search.signal?.aborted).toBe(true);
        expect(screen.queryByText('Finding the middle')).toBeNull();
        expect(findButton()).toBeTruthy();
    });

    it('should open Results with the search, including the categories', async () => {
        const pending = holdNextSearch();
        await renderHome();
        await enterAddress('Them', 'Lake Merritt, Oakland');
        await fireEvent.press(findButton());
        const search = await pending;

        await act(async () =>
            search.finish({
                kind: 'results',
                restaurants: [],
                participants: [],
                searchCenter: { latitude: 37.78, longitude: -122.34 },
            }),
        );

        expect(await screen.findByText('Results screen')).toBeTruthy();
        expect(navigationRef.getCurrentRoute()?.params).toEqual({
            restaurants: [],
            participants: [],
            searchCenter: { latitude: 37.78, longitude: -122.34 },
            travelMode: 'driving',
            categories: ['restaurant'],
        });
    });

    it.each(['empty', 'error'] as const)('should open No Results with the message when the search is %s', async (kind) => {
        const pending = holdNextSearch();
        await renderHome();
        await enterAddress('Them', 'Lake Merritt, Oakland');
        await fireEvent.press(findButton());
        const search = await pending;

        await act(async () => search.finish({ kind, message: 'Nothing found nearby.' }));

        expect(await screen.findByText('No results: Nothing found nearby.')).toBeTruthy();
    });

    it('should leave Home alone when a cancelled search finishes later', async () => {
        const pending = holdNextSearch();
        await renderHome();
        await enterAddress('Them', 'Lake Merritt, Oakland');
        await fireEvent.press(findButton());
        const search = await pending;
        await fireEvent.press(screen.getByRole('button', { name: 'Cancel search' }));

        await act(async () => search.finish({ kind: 'error', message: 'Too late' }));

        await waitFor(() => expect(navigationRef.getCurrentRoute()?.name).toBe('Home'));
        expect(screen.queryByText('No results: Too late')).toBeNull();
    });
});

describe('HomeScreen layout and pickers', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should lay the sheet out at the bottom of the keyboard-avoiding view, not absolutely', async () => {
        // An absolutely positioned child is placed against its parent's edges, so the
        // padding iOS adds for the keyboard would not move it; in normal flow it does.
        await renderHome();

        const container = screen.getByTestId('home-sheet-container');
        const sheet = within(container).getByTestId('home-sheet');

        expect(StyleSheet.flatten(container.props.style)).toEqual(
            expect.objectContaining({ flex: 1, justifyContent: 'flex-end' }),
        );
        expect(StyleSheet.flatten(sheet.props.style).position).not.toBe('absolute');
    });

    it('should close an open picker with the Android back button instead of leaving the app', async () => {
        const handlers: Parameters<typeof BackHandler.addEventListener>[1][] = [];
        jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
            handlers.push(handler);
            return { remove: jest.fn() };
        });
        const dismiss = jest.spyOn(BottomSheetModal.prototype, 'dismiss');
        await renderHome();
        // The navigation container listens too; only count what opening the picker adds.
        const listenersBefore = handlers.length;

        await fireEvent.press(screen.getByRole('button', { name: 'Travel mode, Drive' }));

        expect(handlers).toHaveLength(listenersBefore + 1);
        expect(handlers[handlers.length - 1]({ type: 'hardwareBackPress', timeStamp: 0 })).toBe(true);
        expect(dismiss).toHaveBeenCalledTimes(1);
    });
});

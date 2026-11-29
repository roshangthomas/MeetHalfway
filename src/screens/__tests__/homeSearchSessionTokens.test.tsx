import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { HomeScreen } from '../HomeScreen';
import type { MeetingSearchInput, MeetingSearchResult } from '../../services/meetingSearch';
import type { RootStackParamList } from '../../types';

// Only handleSearch is under test: the search hook is replaced so each search's outcome is
// chosen here, and the location/participant UI is reduced to what drives a search.

const mockSearch = jest.fn<Promise<MeetingSearchResult | null>, [MeetingSearchInput]>();

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }), { virtual: true });
jest.mock('expo-location', () => ({ hasServicesEnabledAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('../../utils/haptics', () => ({
    hapticLight: jest.fn(),
    hapticMedium: jest.fn(),
    hapticSuccess: jest.fn(),
    hapticSelection: jest.fn(),
}));
jest.mock('../../components/StaticMapPreview', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/LoadingOverlay', () => ({ LoadingOverlay: () => null }));
jest.mock('../../components/OfflineNotice', () => ({ OfflineNotice: () => null }));
jest.mock('../../components/TravelModePicker', () => ({ TravelModePicker: () => null }));
jest.mock('../../components/CategoryPicker', () => ({ CategoryPicker: () => null }));
jest.mock('../../components/LocationInput', () => {
    const { Pressable: MockPressable, Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
    return {
    // Picking a prediction: the text changes, then the place and its session token are reported.
    LocationInput: ({
        onChangeText,
        onPlaceSelected,
    }: {
        onChangeText: (text: string) => void;
        onPlaceSelected?: (placeId: string, description: string, sessionToken: string) => void;
    }) => (
        <MockPressable
            accessibilityLabel="Pick Berkeley"
            onPress={() => {
                onChangeText('Berkeley, CA');
                onPlaceSelected?.('place-1', 'Berkeley, CA', 'token-1');
            }}
        >
            <MockText>Pick Berkeley</MockText>
        </MockPressable>
    ),
    };
});
jest.mock('../../hooks/useLocationPermission', () => ({
    useLocationPermission: () => ({
        permissionStatus: 'granted',
        setPermissionStatus: jest.fn(),
        checkPermission: jest.fn(),
        promptForPreciseLocation: jest.fn(),
    }),
}));
jest.mock('../../services/location', () => ({
    getCurrentLocation: jest.fn(),
    getLastKnownLocation: jest.fn(),
    getLocationFromCache: jest.fn(),
    saveLocationToCache: jest.fn(),
}));
jest.mock('../../hooks/useMeetingSearch', () => ({
    useMeetingSearch: () => ({ isSearching: false, search: mockSearch, cancel: jest.fn() }),
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderHome = () =>
    render(
        <NavigationContainer>
            <Stack.Navigator initialRouteName="Home">
                <Stack.Screen
                    name="Home"
                    component={HomeScreen}
                    initialParams={{ newLocation: { latitude: 37.8, longitude: -122.27 }, newAddress: 'Oakland, CA' }}
                />
            </Stack.Navigator>
        </NavigationContainer>
    );

const sentTokens = () => mockSearch.mock.calls.map(([input]) => input.others.map((other) => other.sessionToken));

beforeEach(() => {
    mockSearch.mockReset();
});

describe('HomeScreen search session tokens', () => {
    it('should send a picked prediction’s token once, even when that search is cancelled', async () => {
        mockSearch.mockResolvedValue(null); // cancelled / replaced: no result comes back
        await renderHome();

        await fireEvent.press(await screen.findByLabelText('Pick Berkeley'));
        await fireEvent.press(screen.getByLabelText('Find meeting places'));
        await waitFor(() => expect(mockSearch).toHaveBeenCalledTimes(1));
        await fireEvent.press(screen.getByLabelText('Find meeting places'));
        await waitFor(() => expect(mockSearch).toHaveBeenCalledTimes(2));

        expect(sentTokens()).toEqual([['token-1'], [null]]);
        expect(mockSearch.mock.calls[1][0].others[0].placeId).toBe('place-1');
    });
});

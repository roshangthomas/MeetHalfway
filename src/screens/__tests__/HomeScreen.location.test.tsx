import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { HomeScreen } from '../HomeScreen';
import { useUserLocation, UseUserLocationResult } from '../../hooks/useUserLocation';
import { ERROR_MESSAGES, INFO_MESSAGES } from '../../constants';
import type { Location, RootStackParamList } from '../../types';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, FontAwesome: () => null }));
jest.mock('../../hooks/useUserLocation', () => ({ useUserLocation: jest.fn() }));
jest.mock('../../components/StaticMapPreview', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/TravelModePicker', () => ({ TravelModePicker: () => null }));
jest.mock('../../components/CategoryPicker', () => ({ CategoryPicker: () => null }));
jest.mock('../../components/LoadingOverlay', () => ({ LoadingOverlay: () => null }));
jest.mock('../../components/OfflineNotice', () => ({
    OfflineNotice: () => {
        const { Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
        return <MockText>Offline notice</MockText>;
    },
}));
jest.mock('../../components/LocationInput', () => ({ LocationInput: () => null }));

const mockUseUserLocation = jest.mocked(useUserLocation);
const CHOSEN: Location = { latitude: 34.05, longitude: -118.24 };

function locationResult(overrides: Partial<UseUserLocationResult>): UseUserLocationResult {
    return {
        status: 'loading',
        location: null,
        address: null,
        error: null,
        permissionStatus: 'granted',
        retry: jest.fn(),
        setUserLocation: jest.fn(),
        requestPreciseLocation: jest.fn(),
        ...overrides,
    };
}

const Stack = createNativeStackNavigator<RootStackParamList>();
const ChangeLocationStub = () => <Text>Change location screen</Text>;
const LocationPermissionStub = () => <Text>Location permission screen</Text>;

type TestNavigationRef = ReturnType<typeof createNavigationContainerRef<RootStackParamList>>;

async function renderHome(navigationRef: TestNavigationRef, initialParams?: RootStackParamList['Home']) {
    await render(
        <NavigationContainer ref={navigationRef}>
            <Stack.Navigator initialRouteName="Home">
                <Stack.Screen name="Home" component={HomeScreen} initialParams={initialParams} />
                <Stack.Screen name="ChangeLocation" component={ChangeLocationStub} />
                <Stack.Screen name="LocationPermission" component={LocationPermissionStub} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}

beforeEach(() => {
    jest.clearAllMocks();
});

describe('HomeScreen location states', () => {
    it('should offer retry and manual entry when the location is unavailable', async () => {
        const retry = jest.fn();
        mockUseUserLocation.mockReturnValue(
            locationResult({ status: 'unavailable', error: ERROR_MESSAGES.LOCATION_TIMEOUT, retry })
        );
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await renderHome(navigationRef);

        expect(screen.getByText(ERROR_MESSAGES.LOCATION_TIMEOUT)).toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: 'Try Again' }));
        expect(retry).toHaveBeenCalledTimes(1);

        await fireEvent.press(screen.getByRole('button', { name: 'Enter Location Manually' }));
        expect(await screen.findByText('Change location screen')).toBeOnTheScreen();
        expect(navigationRef.getCurrentRoute()?.params).toEqual({ previousLocation: null, previousAddress: '' });
    });

    it('should reset to the permission screen exactly once when location is denied', async () => {
        mockUseUserLocation.mockReturnValue(locationResult({ status: 'denied', permissionStatus: 'denied' }));
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        const permissionRouteKeys = new Set<string>();
        navigationRef.addListener('state', () => {
            navigationRef.getRootState()?.routes
                .filter((route) => route.name === 'LocationPermission')
                .forEach((route) => permissionRouteKeys.add(route.key));
        });

        await renderHome(navigationRef);

        expect(await screen.findByText('Location permission screen')).toBeOnTheScreen();
        expect(navigationRef.getRootState()?.routes.map((route) => route.name)).toEqual(['LocationPermission']);
        // Each reset creates a fresh LocationPermission route, so a second reset would add a key.
        expect(permissionRouteKeys.size).toBe(1);
    });

    it('should not show the permission-denied message once a location is set', async () => {
        mockUseUserLocation.mockReturnValue(
            locationResult({ status: 'ready', location: CHOSEN, address: '1 Main St', permissionStatus: 'denied' })
        );
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await renderHome(navigationRef);

        expect(screen.getByText('1 Main St')).toBeOnTheScreen();
        expect(screen.queryByText(ERROR_MESSAGES.LOCATION_PERMISSION_DENIED)).toBeNull();
    });

    it('should apply a location chosen on ChangeLocation as a user override', async () => {
        const setUserLocation = jest.fn();
        mockUseUserLocation.mockReturnValue(locationResult({ status: 'ready', location: CHOSEN, setUserLocation }));
        const navigationRef = createNavigationContainerRef<RootStackParamList>();

        await renderHome(navigationRef, { newLocation: CHOSEN, newAddress: '1 Main St' });

        await waitFor(() => expect(setUserLocation).toHaveBeenCalledWith(CHOSEN, '1 Main St'));
        expect(navigationRef.getCurrentRoute()?.params).toEqual({ newLocation: undefined, newAddress: undefined });
    });

    it('should apply "use my current location" as a device location without an address', async () => {
        const setUserLocation = jest.fn();
        mockUseUserLocation.mockReturnValue(locationResult({ status: 'ready', location: CHOSEN, setUserLocation }));
        const navigationRef = createNavigationContainerRef<RootStackParamList>();

        await renderHome(navigationRef, { newLocation: CHOSEN, newAddress: INFO_MESSAGES.CURRENT_LOCATION });

        await waitFor(() => expect(setUserLocation).toHaveBeenCalledWith(CHOSEN, null));
    });

    it('should leave the offline banner to the app shell', async () => {
        mockUseUserLocation.mockReturnValue(locationResult({ status: 'ready', location: CHOSEN }));
        const navigationRef = createNavigationContainerRef<RootStackParamList>();

        await renderHome(navigationRef);

        expect(screen.queryByText('Offline notice')).toBeNull();
    });
});

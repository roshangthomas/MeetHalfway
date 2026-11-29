import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChangeLocationScreen } from '../ChangeLocationScreen';
import { LocationPermissionScreen } from '../LocationPermissionScreen';
import { getCurrentLocation } from '../../services/location';
import { resolveLocation } from '../../services/geocoding';
import { ERROR_MESSAGES, INFO_MESSAGES, LOCATION_COPY, MIN_TOUCH_TARGET } from '../../constants';
import { logger } from '../../utils/logger';
import type { Location, RootStackParamList } from '../../types';

const mockOpenSettings = jest.fn(() => Promise.resolve());

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../components/LoadingOverlay', () => ({ LoadingOverlay: () => null }));
jest.mock('../../components/LocationInput', () => {
    const { TextInput: MockTextInput } = jest.requireActual<typeof import('react-native')>('react-native');
    return {
        LocationInput: ({ value, onChangeText }: { value: string | null; onChangeText: (text: string) => void }) => (
            <MockTextInput accessibilityLabel="Your location" value={value ?? ''} onChangeText={onChangeText} />
        ),
    };
});
jest.mock('../../hooks/useLocationPermission', () => ({
    areLocationServicesEnabled: jest.fn(() => Promise.resolve(true)),
    useLocationPermission: () => ({
        permissionStatus: 'granted',
        setPermissionStatus: jest.fn(),
        checkPermission: jest.fn(() => Promise.resolve('granted')),
        promptForPreciseLocation: jest.fn(),
        openSettings: mockOpenSettings,
    }),
}));
jest.mock('../../services/location', () => ({ getCurrentLocation: jest.fn() }));
jest.mock('../../services/geocoding', () => ({ resolveLocation: jest.fn() }));

const mockResolveLocation = jest.mocked(resolveLocation);
const mockGetCurrentLocation = jest.mocked(getCurrentLocation);
const RESOLVED: Location = { latitude: 40.7128, longitude: -74.006 };

function deferred<T>() {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>((res) => {
        resolve = res;
    });
    return { promise, resolve };
}

const Stack = createNativeStackNavigator<RootStackParamList>();
const HomeStub = ({ route }: NativeStackScreenProps<RootStackParamList, 'Home'>) => (
    <Text>{route.params?.newAddress ?? 'Home'}</Text>
);

type TestNavigationRef = ReturnType<typeof createNavigationContainerRef<RootStackParamList>>;

async function renderStack(navigationRef: TestNavigationRef) {
    await render(
        <NavigationContainer ref={navigationRef}>
            <Stack.Navigator initialRouteName="Home">
                <Stack.Screen name="Home" component={HomeStub} />
                <Stack.Screen name="ChangeLocation" component={ChangeLocationScreen} />
                <Stack.Screen name="LocationPermission" component={LocationPermissionScreen} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}

async function openChangeLocation(navigationRef: TestNavigationRef, previousAddress = '') {
    await renderStack(navigationRef);
    await act(async () => navigationRef.navigate('ChangeLocation', { previousLocation: null, previousAddress }));
}

const homeParams = (navigationRef: TestNavigationRef) => navigationRef.getRootState()?.routes[0].params;

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
});

describe('ChangeLocationScreen', () => {
    it('should prefill the field with the previous address', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();

        await openChangeLocation(navigationRef, '1 Main St');

        expect(await screen.findByLabelText('Your location')).toHaveDisplayValue('1 Main St');
    });

    it('should ignore an address lookup that finishes after the user went back', async () => {
        const lookup = deferred<Location>();
        mockResolveLocation.mockReturnValueOnce(lookup.promise);
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openChangeLocation(navigationRef);
        await fireEvent.changeText(await screen.findByLabelText('Your location'), '1 Main St');
        // userEvent does not wait for the async handler, so the lookup stays in flight.
        await userEvent.setup().press(screen.getByText('Set My Location'));

        await act(async () => navigationRef.goBack());
        await act(async () => lookup.resolve(RESOLVED));

        await waitFor(() => expect(navigationRef.getCurrentRoute()?.name).toBe('Home'));
        expect(homeParams(navigationRef)).toBeUndefined();
    });

    it('should ignore a current-location fix that arrives after the user went back', async () => {
        const fix = deferred<Location>();
        mockGetCurrentLocation.mockReturnValueOnce(fix.promise);
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openChangeLocation(navigationRef);
        await userEvent.setup().press(await screen.findByText('Use My Current Location'));

        await act(async () => navigationRef.goBack());
        await act(async () => fix.resolve(RESOLVED));

        expect(homeParams(navigationRef)).toBeUndefined();
    });

    it('should return the current location to Home with the current-location label', async () => {
        mockGetCurrentLocation.mockResolvedValueOnce(RESOLVED);
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openChangeLocation(navigationRef);

        await fireEvent.press(await screen.findByText('Use My Current Location'));

        expect(await screen.findByText(INFO_MESSAGES.CURRENT_LOCATION)).toBeOnTheScreen();
        expect(homeParams(navigationRef)).toEqual({ newLocation: RESOLVED, newAddress: INFO_MESSAGES.CURRENT_LOCATION });
    });

    it('should label the current-location button and give it at least a 44pt touch target', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openChangeLocation(navigationRef);

        const button = await screen.findByRole('button', { name: LOCATION_COPY.USE_CURRENT_LOCATION });
        expect(button).toHaveStyle({ minHeight: MIN_TOUCH_TARGET });
    });

    it('should show a failed current-location fix as an alert below the form', async () => {
        mockGetCurrentLocation.mockRejectedValueOnce(new Error('Location request timed out'));
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openChangeLocation(navigationRef);

        await fireEvent.press(await screen.findByRole('button', { name: LOCATION_COPY.USE_CURRENT_LOCATION }));

        expect(await screen.findByRole('alert')).toHaveTextContent(ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE);
    });

    it('should show a user-facing message instead of a raw error when the lookup fails', async () => {
        mockResolveLocation.mockRejectedValueOnce(new Error('Request failed with status code 403'));
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openChangeLocation(navigationRef);
        await fireEvent.changeText(await screen.findByLabelText('Your location'), '1 Main St');

        await fireEvent.press(screen.getByText('Set My Location'));

        expect(await screen.findByText(ERROR_MESSAGES.GEOCODING_FAILED)).toBeOnTheScreen();
        expect(screen.queryByText(/403/)).toBeNull();
    });
});

async function openLocationPermission(navigationRef: TestNavigationRef) {
    await renderStack(navigationRef);
    // Home resets to this screen when location is denied, so it is the only route.
    await act(async () => navigationRef.reset({ index: 0, routes: [{ name: 'LocationPermission' }] }));
}

describe('LocationPermissionScreen', () => {
    it('should replace itself with Home carrying the typed address when the manual lookup succeeds', async () => {
        mockResolveLocation.mockResolvedValueOnce(RESOLVED);
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openLocationPermission(navigationRef);
        await fireEvent.changeText(await screen.findByLabelText('Your location'), '1 Main St');

        await fireEvent.press(screen.getByRole('button', { name: LOCATION_COPY.SUBMIT_LOCATION }));

        expect(await screen.findByText('1 Main St')).toBeOnTheScreen();
        const routes = navigationRef.getRootState()?.routes ?? [];
        expect(routes.map((route) => route.name)).toEqual(['Home']);
        expect(routes[0].params).toEqual({ newLocation: RESOLVED, newAddress: '1 Main St' });
    });

    it('should go to the apply-settings step and back from labelled step links', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openLocationPermission(navigationRef);

        await fireEvent.press(await screen.findByRole('button', { name: LOCATION_COPY.ALREADY_ENABLED }));

        expect(screen.getByRole('header', { name: LOCATION_COPY.a11yStep(2, LOCATION_COPY.STEP_APPLY_TITLE) })).toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: LOCATION_COPY.GO_BACK }));
        expect(screen.getByRole('header', { name: LOCATION_COPY.a11yStep(1, LOCATION_COPY.STEP_ENABLE_TITLE) })).toBeOnTheScreen();
    });

    it('should give the step links at least a 44pt touch target', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openLocationPermission(navigationRef);

        expect(await screen.findByRole('button', { name: LOCATION_COPY.ALREADY_ENABLED })).toHaveStyle({
            minHeight: MIN_TOUCH_TARGET,
        });
    });

    it('should start again from a fresh Home when Refresh App is pressed', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await openLocationPermission(navigationRef);
        await fireEvent.press(await screen.findByRole('button', { name: LOCATION_COPY.ALREADY_ENABLED }));

        await fireEvent.press(screen.getByRole('button', { name: LOCATION_COPY.REFRESH_APP }));

        expect(await screen.findByText('Home')).toBeOnTheScreen();
        const routes = navigationRef.getRootState()?.routes ?? [];
        expect(routes.map((route) => route.name)).toEqual(['Home']);
        expect(routes[0].params).toBeUndefined();
    });

    it('should open the settings that fix location access', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await renderStack(navigationRef);
        await act(async () => navigationRef.navigate('LocationPermission'));

        await fireEvent.press(await screen.findByText('Open Location Settings'));

        expect(mockOpenSettings).toHaveBeenCalledTimes(1);
    });

    it('should show a user-facing message instead of a raw error when the manual address fails', async () => {
        mockResolveLocation.mockRejectedValueOnce(new Error('Request failed with status code 403'));
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await renderStack(navigationRef);
        await act(async () => navigationRef.navigate('LocationPermission'));
        await fireEvent.changeText(await screen.findByLabelText('Your location'), '1 Main St');

        await fireEvent.press(screen.getByText('Submit Location'));

        expect(await screen.findByText(ERROR_MESSAGES.GEOCODING_FAILED)).toBeOnTheScreen();
        expect(screen.queryByText(/403/)).toBeNull();
    });
});

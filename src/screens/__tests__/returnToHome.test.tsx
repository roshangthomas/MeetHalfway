import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChangeLocationScreen } from '../ChangeLocationScreen';
import { NoResultsScreen } from '../NoResultsScreen';
import type { Location, RootStackParamList } from '../../types';

// React Navigation 7's navigate() pushes a new route instead of returning to an
// existing one. These tests pin the "return to Home" flows to the original Home
// route so they never stack a duplicate Home screen.

const RESOLVED_LOCATION: Location = { latitude: 40.7128, longitude: -74.006 };

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }), { virtual: true });
jest.mock('expo-location', () => ({
    hasServicesEnabledAsync: jest.fn(() => Promise.resolve(true)),
}));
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
        checkPermission: jest.fn(),
        promptForPreciseLocation: jest.fn(),
        openSettings: jest.fn(),
    }),
}));
jest.mock('../../services/location', () => ({ getCurrentLocation: jest.fn() }));
jest.mock('../../services/geocoding', () => ({
    resolveLocation: jest.fn(() => Promise.resolve({ latitude: 40.7128, longitude: -74.006 })),
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

const HomeStub = ({ route }: NativeStackScreenProps<RootStackParamList, 'Home'>) => (
    <Text>{route.params?.newAddress ?? 'Home'}</Text>
);

type TestNavigationRef = ReturnType<typeof createNavigationContainerRef<RootStackParamList>>;

function getStackRoutes(navigationRef: TestNavigationRef) {
    const state = navigationRef.getRootState();
    if (!state) {
        throw new Error('Navigation state is not ready');
    }
    return state.routes;
}

async function renderStack(navigationRef: TestNavigationRef) {
    await render(
        <NavigationContainer ref={navigationRef}>
            <Stack.Navigator initialRouteName="Home">
                <Stack.Screen name="Home" component={HomeStub} />
                <Stack.Screen name="ChangeLocation" component={ChangeLocationScreen} />
                <Stack.Screen name="NoResults" component={NoResultsScreen} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}

describe('return to Home navigation', () => {
    it('should pop back to the original Home route when NoResults "Return to Search" is pressed', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await renderStack(navigationRef);
        const homeKey = getStackRoutes(navigationRef)[0].key;

        await act(async () => navigationRef.navigate('NoResults', { errorMessage: 'Nothing nearby' }));
        await fireEvent.press(await screen.findByText('Return to Search'));

        await waitFor(() => expect(navigationRef.getCurrentRoute()?.name).toBe('Home'));
        expect(getStackRoutes(navigationRef).map((route) => route.key)).toEqual([homeKey]);
    });

    it('should pop back to the original Home route with the new location when ChangeLocation submits', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await renderStack(navigationRef);
        const homeKey = getStackRoutes(navigationRef)[0].key;

        await act(async () => navigationRef.navigate('ChangeLocation', { previousLocation: null, previousAddress: '' }));
        await fireEvent.changeText(await screen.findByLabelText('Your location'), '1 Main St');
        await fireEvent.press(screen.getByText('Set My Location'));

        expect(await screen.findByText('1 Main St')).toBeOnTheScreen();
        const routes = getStackRoutes(navigationRef);
        expect(routes.map((route) => route.key)).toEqual([homeKey]);
        expect(routes[0].params).toEqual({ newLocation: RESOLVED_LOCATION, newAddress: '1 Main St' });
    });
});

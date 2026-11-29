import React, { useState } from 'react';
import { AccessibilityInfo, Pressable, Text } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { NoResultsScreen } from '../NoResultsScreen';
import { ERROR_MESSAGES, MIN_TOUCH_TARGET, NO_RESULTS_COPY } from '../../constants';
import type { RootStackParamList } from '../../types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const announce = jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions);

beforeEach(() => {
    announce.mockClear();
});

/** Stands in for Home's inputs: a value the user typed that must survive the round trip. */
const HomeStub = () => {
    const [address, setAddress] = useState('');
    return (
        <Pressable accessibilityRole="button" onPress={() => setAddress('1 Main St')}>
            <Text>{address ? `Typed: ${address}` : 'Type address'}</Text>
        </Pressable>
    );
};

type TestNavigationRef = ReturnType<typeof createNavigationContainerRef<RootStackParamList>>;

async function showNoResults(navigationRef: TestNavigationRef, errorMessage?: string) {
    await render(
        <NavigationContainer ref={navigationRef}>
            <Stack.Navigator initialRouteName="Home">
                <Stack.Screen name="Home" component={HomeStub} />
                <Stack.Screen name="NoResults" component={NoResultsScreen} />
            </Stack.Navigator>
        </NavigationContainer>
    );
    await fireEvent.press(screen.getByText('Type address'));
    await act(async () => navigationRef.navigate('NoResults', { errorMessage }));
}

describe('NoResultsScreen', () => {
    it('should explain an empty search with the no-results title and suggestions', async () => {
        await showNoResults(createNavigationContainerRef<RootStackParamList>(), ERROR_MESSAGES.NO_PLACES_FOUND);

        expect(screen.getByRole('header', { name: 'No Results Found' })).toBeOnTheScreen();
        expect(screen.getByText(ERROR_MESSAGES.NO_PLACES_FOUND)).toBeOnTheScreen();
        expect(screen.getByText(/Selecting different venue categories/)).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'Return to Search' })).toBeOnTheScreen();
    });

    it('should title a failed search from its error message instead of claiming no results', async () => {
        await showNoResults(createNavigationContainerRef<RootStackParamList>(), ERROR_MESSAGES.NETWORK_ERROR);

        expect(screen.queryByText('No Results Found')).toBeNull();
        expect(screen.getByRole('header', { name: "Couldn't Complete the Search" })).toBeOnTheScreen();
        expect(screen.getByText(ERROR_MESSAGES.NETWORK_ERROR)).toBeOnTheScreen();
    });

    it('should go back to Home with its inputs intact when Try Again is pressed', async () => {
        const navigationRef = createNavigationContainerRef<RootStackParamList>();
        await showNoResults(navigationRef, ERROR_MESSAGES.API_QUOTA_EXCEEDED);

        await fireEvent.press(screen.getByRole('button', { name: 'Try Again' }));

        expect(await screen.findByText('Typed: 1 Main St')).toBeOnTheScreen();
        expect(navigationRef.getRootState()?.routes.map((route) => route.name)).toEqual(['Home']);
    });

    it('should read out the title and message when the screen opens', async () => {
        await showNoResults(createNavigationContainerRef<RootStackParamList>(), ERROR_MESSAGES.NETWORK_ERROR);

        expect(announce).toHaveBeenCalledWith(
            NO_RESULTS_COPY.announcement(NO_RESULTS_COPY.ERROR_TITLE, ERROR_MESSAGES.NETWORK_ERROR),
            { queue: true }
        );
    });

    it('should read each tip without the bullet character', async () => {
        await showNoResults(createNavigationContainerRef<RootStackParamList>(), ERROR_MESSAGES.NO_PLACES_FOUND);

        for (const tip of NO_RESULTS_COPY.TIPS) {
            expect(screen.getByLabelText(tip)).toBeOnTheScreen();
        }
    });

    it('should give the action button at least a 44pt touch target', async () => {
        await showNoResults(createNavigationContainerRef<RootStackParamList>(), ERROR_MESSAGES.NO_PLACES_FOUND);

        expect(screen.getByRole('button', { name: 'Return to Search' })).toHaveStyle({ minHeight: MIN_TOUCH_TARGET });
    });

    it('should never display a message that is not one of the app messages', async () => {
        await showNoResults(createNavigationContainerRef<RootStackParamList>(), 'Request failed with status code 403');

        expect(screen.queryByText(/403/)).toBeNull();
        expect(screen.getByText(ERROR_MESSAGES.NO_VENUES_FOUND)).toBeOnTheScreen();
    });
});

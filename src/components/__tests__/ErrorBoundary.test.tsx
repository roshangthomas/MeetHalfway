import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ErrorBoundary } from '../ErrorBoundary';
import { navigationRef } from '../../navigation/navigationRef';
import { ERROR_MESSAGES } from '../../constants';
import { logger } from '../../utils/logger';
import { AA_SMALL_TEXT, renderedTextContrast } from '../../test-utils/contrast';
import type { RootStackParamList } from '../../types';

const SECRET_DETAIL = 'TypeError: undefined is not an object (evaluating restaurant.travel[0])';

const Stack = createNativeStackNavigator<RootStackParamList>();
const HomeStub = () => <Text>Home screen</Text>;
// Always throws, so "Try Again" alone can never recover from it.
const BrokenScreen = () => {
    throw new Error(SECRET_DETAIL);
};
const BrokenScreenWithOwnBoundary = () => (
    <ErrorBoundary>
        <BrokenScreen />
    </ErrorBoundary>
);

async function renderApp(brokenScreen: React.ComponentType) {
    await render(
        <NavigationContainer ref={navigationRef}>
            <ErrorBoundary>
                <Stack.Navigator initialRouteName="Home">
                    <Stack.Screen name="Home" component={HomeStub} />
                    <Stack.Screen name="NoResults" component={brokenScreen} />
                </Stack.Navigator>
            </ErrorBoundary>
        </NavigationContainer>
    );
    await act(async () => navigationRef.navigate('NoResults', {}));
}

beforeEach(() => {
    jest.restoreAllMocks();
    // React reports caught render errors through console.error; keep the test output readable.
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
});

describe('ErrorBoundary', () => {
    it('should show a generic message instead of the raw error', async () => {
        await renderApp(BrokenScreen);

        expect(screen.getByText(ERROR_MESSAGES.UNEXPECTED_ERROR_BODY)).toBeOnTheScreen();
        expect(screen.queryByText(SECRET_DETAIL)).toBeNull();
    });

    it('should log the caught error', async () => {
        await renderApp(BrokenScreen);

        expect(logger.error).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ message: SECRET_DETAIL }), expect.anything());
    });

    it('should keep a Try Again button', async () => {
        await renderApp(BrokenScreen);

        expect(screen.getByRole('button', { name: 'Try Again' })).toBeOnTheScreen();
    });

    it('should leave a screen that keeps failing when Go to Home is pressed at the app level', async () => {
        await renderApp(BrokenScreen);

        await fireEvent.press(screen.getByRole('button', { name: 'Go to Home' }));

        expect(await screen.findByText('Home screen')).toBeOnTheScreen();
        expect(navigationRef.getRootState()?.routes.map((route) => route.name)).toEqual(['Home']);
    });

    it.each([ERROR_MESSAGES.UNEXPECTED_ERROR_TITLE, ERROR_MESSAGES.UNEXPECTED_ERROR_BODY, 'Try Again', 'Go to Home'])(
        'should render "%s" with at least 4.5:1 contrast',
        async (text) => {
            await renderApp(BrokenScreen);

            expect(renderedTextContrast(screen.getByText(text))).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
        },
    );

    it('should leave a screen that keeps failing when Go to Home is pressed inside the screen', async () => {
        await renderApp(BrokenScreenWithOwnBoundary);

        await fireEvent.press(screen.getByRole('button', { name: 'Go to Home' }));

        expect(await screen.findByText('Home screen')).toBeOnTheScreen();
        expect(navigationRef.getRootState()?.routes.map((route) => route.name)).toEqual(['Home']);
    });
});

import React from 'react';
import { FlatList, Text } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { Participant, ParticipantTravel, Restaurant, RootStackParamList } from '../../types';
import { SavedPlacesProvider } from '../../providers/SavedPlacesProvider';
import { ResultsScreen } from '../ResultsScreen';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));

// The real FilterModal is sliders in a Modal; its own tests cover it. Here it only
// needs to hand filters back to the screen.
jest.mock('../../components/FilterModal', () => {
    const { Pressable: MockPressable, Text: MockText } = jest.requireActual<typeof import('react-native')>('react-native');
    return {
        FilterModal: ({ visible, onApply }: { visible: boolean; onApply: (filters: object) => void }) =>
            visible ? (
                <MockPressable onPress={() => onApply({ minRating: 5, minReviews: 0, maxPrice: 4 })}>
                    <MockText>Apply strict filters</MockText>
                </MockPressable>
            ) : null,
    };
});

const leg = (minutes: number | null): ParticipantTravel => ({
    minutes,
    durationText: null,
    distanceMeters: null,
    distanceText: null,
});

const place = (id: string, name: string, overrides: Partial<Restaurant>): Restaurant => ({
    id,
    name,
    latitude: 37.78,
    longitude: -122.34,
    address: null,
    rating: 4,
    totalRatings: 100,
    priceLevel: 2,
    types: ['restaurant'],
    photoUrls: [],
    isOpenNow: true,
    travel: [leg(14), leg(16)],
    maxTimeDifference: 2,
    averageTravelTime: 15,
    score: 1,
    ...overrides,
});

const RESTAURANTS: Restaurant[] = [
    place('alpha', 'Alpha', { score: 3, rating: 4.0, maxTimeDifference: 10, travel: [leg(10), leg(20)] }),
    place('bravo', 'Bravo', { score: 2, rating: 4.8, maxTimeDifference: 1, travel: [leg(15), leg(16)] }),
    place('charlie', 'Charlie', { score: 1, rating: 3.9, maxTimeDifference: 5, travel: [leg(12), leg(17)] }),
];

const PARTICIPANTS: Participant[] = [
    { name: 'You', address: '2145 Mission St', location: { latitude: 37.76, longitude: -122.42 } },
    { name: 'Them', address: 'Lake Merritt', location: { latitude: 37.8, longitude: -122.26 } },
];

const SAFE_AREA_METRICS = {
    frame: { x: 0, y: 0, width: 402, height: 874 },
    insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const HomeStub = () => <Text>Home screen</Text>;
const DetailStub = ({ route }: NativeStackScreenProps<RootStackParamList, 'RestaurantDetail'>) => (
    <Text>{`Detail for ${route.params.restaurant.name}`}</Text>
);

const navigationRef = createNavigationContainerRef<RootStackParamList>();

const renderResults = async () => {
    await render(
        <GestureHandlerRootView>
            <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
                <SavedPlacesProvider>
                    <NavigationContainer ref={navigationRef}>
                        <Stack.Navigator initialRouteName="Home">
                            <Stack.Screen name="Home" component={HomeStub} />
                            <Stack.Screen name="Results" component={ResultsScreen} />
                            <Stack.Screen name="RestaurantDetail" component={DetailStub} />
                        </Stack.Navigator>
                    </NavigationContainer>
                </SavedPlacesProvider>
            </SafeAreaProvider>
        </GestureHandlerRootView>,
    );
    await act(async () =>
        navigationRef.navigate('Results', {
            restaurants: RESTAURANTS,
            participants: PARTICIPANTS,
            searchCenter: { latitude: 37.78, longitude: -122.34 },
            travelMode: 'driving',
            categories: ['restaurant', 'bar'],
        }),
    );
};

const rowNames = () => screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((element) => element.props.children);
const rowFor = (name: string) => screen.getByLabelText(new RegExp(`^\\d+\\. ${name}\\. `));
const pinFor = (rank: number, name: string) => screen.getByLabelText(`${rank}. ${name}`);

describe('ResultsScreen', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should hide the stack header and summarise the search', async () => {
        await renderResults();

        expect(navigationRef.getCurrentOptions()).toEqual(expect.objectContaining({ headerShown: false }));
        expect(screen.getByText('3 places in the middle')).toBeTruthy();
        expect(screen.getByText('Drive · Restaurants, Bars')).toBeTruthy();
    });

    it('should list places by best match first', async () => {
        await renderResults();

        expect(rowNames()).toEqual(['Alpha', 'Bravo', 'Charlie']);
        expect(screen.getByRole('button', { name: 'Best match' }).props.accessibilityState).toEqual({ selected: true });
    });

    it('should reorder rows and renumber pins when a sort chip is chosen', async () => {
        await renderResults();

        await fireEvent.press(screen.getByRole('button', { name: 'Fairest' }));
        expect(rowNames()).toEqual(['Bravo', 'Charlie', 'Alpha']);
        expect(pinFor(1, 'Bravo')).toBeTruthy();

        await fireEvent.press(screen.getByRole('button', { name: 'Top rated' }));
        expect(rowNames()).toEqual(['Bravo', 'Alpha', 'Charlie']);
        expect(pinFor(3, 'Charlie')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Top rated' }).props.accessibilityState).toEqual({ selected: true });
        expect(screen.getByRole('button', { name: 'Fairest' }).props.accessibilityState).toEqual({ selected: false });
    });

    it('should highlight the top result and its pin to begin with', async () => {
        await renderResults();

        expect(rowFor('Alpha').props.accessibilityState).toEqual({ selected: true });
        expect(pinFor(1, 'Alpha').props.accessibilityState).toEqual({ selected: true });
    });

    it('should select the matching row when a pin is tapped', async () => {
        await renderResults();

        await fireEvent.press(pinFor(3, 'Charlie'));

        expect(rowFor('Charlie').props.accessibilityState).toEqual({ selected: true });
        expect(rowFor('Alpha').props.accessibilityState).toEqual({ selected: false });
        expect(pinFor(3, 'Charlie').props.accessibilityState).toEqual({ selected: true });
        expect(pinFor(1, 'Alpha').props.accessibilityState).toEqual({ selected: false });
    });

    it('should scroll the list to the row of a tapped pin', async () => {
        const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
        await renderResults();

        await fireEvent.press(pinFor(3, 'Charlie'));

        await waitFor(() => expect(scrollToIndex).toHaveBeenCalledWith({ index: 2, animated: true, viewPosition: 0 }));
    });

    it('should scroll the list back to the top when the sort changes', async () => {
        const scrollToOffset = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => undefined);
        await renderResults();

        await fireEvent.press(screen.getByRole('button', { name: 'Fairest' }));

        await waitFor(() => expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false }));
    });

    it('should toggle the saved state when a heart is pressed', async () => {
        await renderResults();
        const heart = () => screen.getByLabelText('Save Bravo');
        expect(heart().props.accessibilityState).toEqual({ checked: false });

        await fireEvent.press(heart());
        expect(heart().props.accessibilityState).toEqual({ checked: true });

        await fireEvent.press(heart());
        expect(heart().props.accessibilityState).toEqual({ checked: false });
    });

    it('should show the empty-filter message in the sheet when filters exclude everything', async () => {
        await renderResults();

        await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
        await fireEvent.press(screen.getByText('Apply strict filters'));

        expect(screen.getByText('0 places in the middle')).toBeTruthy();
        expect(
            screen.getByText('No restaurants match your current filters. Try adjusting your filters to see more results.'),
        ).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Filters (1)' })).toBeTruthy();
    });

    it('should open the place when its row is pressed', async () => {
        await renderResults();

        await fireEvent.press(rowFor('Bravo'));

        expect(await screen.findByText('Detail for Bravo')).toBeTruthy();
        expect(navigationRef.getCurrentRoute()?.params).toEqual(
            expect.objectContaining({ participants: PARTICIPANTS, travelMode: 'driving' }),
        );
    });

    it.each(['Back', 'Edit'])('should go back to Home when %s is pressed', async (label) => {
        await renderResults();

        await fireEvent.press(screen.getByRole('button', { name: label }));

        expect(navigationRef.getCurrentRoute()?.name).toBe('Home');
    });
});

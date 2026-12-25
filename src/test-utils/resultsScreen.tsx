/**
 * Shared set-up for the Results screen tests: venue fixtures and a stack with the
 * screen between a Home stub and a RestaurantDetail stub, inside the app's providers.
 */
import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { act, render, screen } from '@testing-library/react-native';
import type { Participant, ParticipantTravel, PlaceSummary, Restaurant, RootStackParamList } from '../types';
import { SavedPlacesProvider } from '../providers/SavedPlacesProvider';
import { ResultsScreen } from '../screens/ResultsScreen';

export const leg = (minutes: number | null): ParticipantTravel => ({
    minutes,
    durationText: null,
    distanceMeters: null,
    distanceText: null,
});

export const place = (id: string, name: string, overrides: Partial<Restaurant>): Restaurant => ({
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

export const PARTICIPANTS: Participant[] = [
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

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export const renderResults = async (restaurants: Restaurant[], moreVenues?: PlaceSummary[]) => {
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
            restaurants,
            moreVenues,
            participants: PARTICIPANTS,
            searchCenter: { latitude: 37.78, longitude: -122.34 },
            travelMode: 'driving',
            categories: ['restaurant', 'bar'],
        }),
    );
};

/** A result row's main button, found by its "{rank}. {name}. …" label. */
export const rowFor = (name: string) => screen.getByLabelText(new RegExp(`^\\d+\\. ${name}\\. `));
/** A map pin, labelled "{rank}. {name}". */
export const pinFor = (rank: number, name: string) => screen.getByLabelText(`${rank}. ${name}`);

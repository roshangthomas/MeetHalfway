import React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import BottomSheet, { BottomSheetFlatList, BottomSheetModal, BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import Animated from 'react-native-reanimated';
import MapView, { Marker } from 'react-native-maps';

const keyExtractor = (item: string) => item;
const renderRow = ({ item }: { item: string }) => <Text>{item}</Text>;

/**
 * Guards the Jest setup (jest.setup.ts, jest.resolver.js, __mocks__/): the native
 * libraries the redesign uses must render together in the app's provider tree.
 */
describe('native library test setup', () => {
    it('should render a map, an animated view and bottom sheets inside the app providers', async () => {
        await render(
            <GestureHandlerRootView>
                <BottomSheetModalProvider>
                    <MapView testID="map">
                        <Marker coordinate={{ latitude: 1, longitude: 2 }} accessibilityLabel="Marker" />
                    </MapView>
                    <Animated.View testID="animated" />
                    <BottomSheet snapPoints={['54%']}>
                        <BottomSheetFlatList data={['Row']} keyExtractor={keyExtractor} renderItem={renderRow} />
                    </BottomSheet>
                    <BottomSheetModal>
                        <Text>Picker</Text>
                    </BottomSheetModal>
                </BottomSheetModalProvider>
            </GestureHandlerRootView>,
        );

        expect(screen.getByTestId('map')).toBeTruthy();
        expect(screen.getByLabelText('Marker')).toBeTruthy();
        expect(screen.getByTestId('animated')).toBeTruthy();
        expect(screen.getByText('Row')).toBeTruthy();
        expect(screen.getByText('Picker')).toBeTruthy();
    });
});

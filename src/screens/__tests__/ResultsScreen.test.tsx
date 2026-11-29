import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import type { Restaurant } from '../../types';
import {
    leg,
    navigationRef,
    PARTICIPANTS,
    pinFor,
    place,
    renderResults as renderResultsWith,
    rowFor,
} from '../../test-utils/resultsScreen';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));

// The library's sheet mock, except the sheet is a host view so tests can fire its
// onChange (the sheet settling on a snap point).
jest.mock('@gorhom/bottom-sheet', () => {
    const sheetMock = jest.requireActual('@gorhom/bottom-sheet/mock');
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    return {
        ...sheetMock,
        __esModule: true,
        default: ({ children, onChange }: { children: React.ReactNode; onChange?: (index: number) => void }) => (
            <MockView testID="results-sheet" {...{ onChange }}>
                {children}
            </MockView>
        ),
    };
});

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

const RESTAURANTS: Restaurant[] = [
    place('alpha', 'Alpha', { score: 3, rating: 4.0, maxTimeDifference: 10, travel: [leg(10), leg(20)] }),
    place('bravo', 'Bravo', { score: 2, rating: 4.8, maxTimeDifference: 1, travel: [leg(15), leg(16)] }),
    place('charlie', 'Charlie', { score: 1, rating: 3.9, maxTimeDifference: 5, travel: [leg(12), leg(17)] }),
];

const renderResults = () => renderResultsWith(RESTAURANTS);

const rowNames = () => screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((element) => element.props.children);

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

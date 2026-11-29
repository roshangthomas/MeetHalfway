import React from 'react';
import { FlatList } from 'react-native';
import { fireEvent, screen, within } from '@testing-library/react-native';
import type { Restaurant } from '../../types';
import { pinFor, place, renderResults, rowFor } from '../../test-utils/resultsScreen';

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

const SIX_PLACES: Restaurant[] = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'].map((name, index) =>
    place(name.toLowerCase(), name, { score: 10 - index, rating: 4 + index / 10, maxTimeDifference: index }),
);

/**
 * Lays the screen out as on an 874pt-tall phone with a 120pt sheet header. At the
 * default 54% snap, the list shows 472 - 19 (handle) - 120 = 333pt: rows 1-3 fit,
 * row 4 is cut off. At 30% only row 1 fits.
 */
const layOutScreen = async () => {
    await fireEvent(screen.getByTestId('results-screen'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 874 } },
    });
    await fireEvent(screen.getByTestId('results-sheet-header'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 120 } },
    });
};

const settleSheetAt = (index: number) => fireEvent(screen.getByTestId('results-sheet'), 'change', index);
const pinnedSlot = () => screen.queryByTestId('pinned-result');

describe('ResultsScreen pinned place', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should pin a tapped place above the list when its row is off screen below the top snap', async () => {
        const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
        await renderResults(SIX_PLACES);
        await layOutScreen();

        await fireEvent.press(pinFor(5, 'Echo'));

        const slot = pinnedSlot();
        expect(slot).not.toBeNull();
        expect(within(screen.getByTestId('pinned-result')).getByLabelText(/^Selected place\. 5\. Echo\. /)).toBeTruthy();
        expect(scrollToIndex).not.toHaveBeenCalled();
    });

    it('should not pin a place whose row is already on screen', async () => {
        await renderResults(SIX_PLACES);
        await layOutScreen();

        await fireEvent.press(pinFor(2, 'Bravo'));

        expect(pinnedSlot()).toBeNull();
        expect(rowFor('Bravo').props.accessibilityState).toEqual({ selected: true });
    });

    it('should scroll to the row instead of pinning it at the top snap', async () => {
        const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
        await renderResults(SIX_PLACES);
        await layOutScreen();
        await settleSheetAt(2);

        await fireEvent.press(pinFor(5, 'Echo'));

        expect(scrollToIndex).toHaveBeenCalledWith({ index: 4, animated: true, viewPosition: 0 });
        expect(pinnedSlot()).toBeNull();
    });

    it('should scroll to a pinned row and drop the pin once the sheet reaches the top snap', async () => {
        const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
        await renderResults(SIX_PLACES);
        await layOutScreen();
        await fireEvent.press(pinFor(5, 'Echo'));

        await settleSheetAt(2);

        expect(scrollToIndex).toHaveBeenCalledWith({ index: 4, animated: true, viewPosition: 0 });
        expect(pinnedSlot()).toBeNull();
    });

    it('should drop the pin when the sheet opens far enough to show the row', async () => {
        await renderResults(SIX_PLACES);
        await layOutScreen();
        await settleSheetAt(0);
        await fireEvent.press(pinFor(2, 'Bravo'));
        expect(pinnedSlot()).not.toBeNull();

        await settleSheetAt(1);

        expect(pinnedSlot()).toBeNull();
    });

    it('should drop the pin when the sort changes', async () => {
        await renderResults(SIX_PLACES);
        await layOutScreen();
        await fireEvent.press(pinFor(5, 'Echo'));

        await fireEvent.press(screen.getByRole('button', { name: 'Fairest' }));

        expect(pinnedSlot()).toBeNull();
    });

    it('should keep the pin and the tapped place selected when a list drag moves the sheet', async () => {
        const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => undefined);
        await renderResults(SIX_PLACES);
        await layOutScreen();
        await fireEvent.press(pinFor(5, 'Echo'));

        // Below the top snap a drag on the list moves the sheet, but the list still reports it.
        await fireEvent(screen.getByTestId('results-list'), 'scrollBeginDrag', {
            nativeEvent: { contentOffset: { x: 0, y: 0 } },
        });
        expect(pinnedSlot()).not.toBeNull();
        expect(rowFor('Echo').props.accessibilityState).toEqual({ selected: true });

        await settleSheetAt(2);
        expect(scrollToIndex).toHaveBeenCalledWith({ index: 4, animated: true, viewPosition: 0 });
    });

    it('should open the pinned place when it is pressed', async () => {
        await renderResults(SIX_PLACES);
        await layOutScreen();
        await fireEvent.press(pinFor(5, 'Echo'));

        await fireEvent.press(within(screen.getByTestId('pinned-result')).getByLabelText(/^Selected place\. /));

        expect(await screen.findByText('Detail for Echo')).toBeTruthy();
    });

    it('should toggle the saved state from the pinned place', async () => {
        await renderResults(SIX_PLACES);
        await layOutScreen();
        await fireEvent.press(pinFor(5, 'Echo'));
        const heart = () => within(screen.getByTestId('pinned-result')).getByLabelText('Save Echo');

        await fireEvent.press(heart());

        expect(heart().props.accessibilityState).toEqual({ checked: true });
    });

    it('should scroll back to the top on a sort change at any snap point', async () => {
        const scrollToOffset = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => undefined);
        await renderResults(SIX_PLACES);
        await layOutScreen();

        // The sheet keeps whatever offset the list had when it was dragged down by its grabber.
        await fireEvent.press(screen.getByRole('button', { name: 'Fairest' }));
        expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });

        scrollToOffset.mockClear();
        await settleSheetAt(2);
        await fireEvent.press(screen.getByRole('button', { name: 'Top rated' }));
        expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });
    });
});

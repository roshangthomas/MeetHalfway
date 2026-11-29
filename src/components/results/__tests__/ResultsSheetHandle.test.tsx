import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ResultsSheetHandle } from '../ResultsSheetHandle';
import { RESULTS_SNAP_POINTS } from '../resultsSheet';

const mockSnapToIndex = jest.fn();
let mockCurrentIndex = 1;

jest.mock('@gorhom/bottom-sheet', () => ({
    __esModule: true,
    useBottomSheet: () => ({
        snapToIndex: mockSnapToIndex,
        animatedIndex: { get: () => mockCurrentIndex },
    }),
}));

const LAST_INDEX = RESULTS_SNAP_POINTS.length - 1;

const renderHandle = () => render(<ResultsSheetHandle />);

const fireAction = (actionName: string) =>
    fireEvent(screen.getByLabelText('Results list'), 'accessibilityAction', { nativeEvent: { actionName } });

describe('ResultsSheetHandle', () => {
    beforeEach(() => {
        mockSnapToIndex.mockClear();
        mockCurrentIndex = 1;
    });

    it('should be an adjustable control for screen readers', async () => {
        await renderHandle();

        const handle = screen.getByLabelText('Results list');
        expect(handle.props.accessibilityRole).toBe('adjustable');
        expect(handle.props.accessibilityActions).toEqual([{ name: 'increment' }, { name: 'decrement' }]);
    });

    it('should open the sheet one step further on increment', async () => {
        await renderHandle();

        await fireAction('increment');

        expect(mockSnapToIndex).toHaveBeenCalledWith(2);
    });

    it('should lower the sheet one step on decrement', async () => {
        await renderHandle();

        await fireAction('decrement');

        expect(mockSnapToIndex).toHaveBeenCalledWith(0);
    });

    it('should not go past the highest or lowest snap point', async () => {
        await renderHandle();

        mockCurrentIndex = LAST_INDEX;
        await fireAction('increment');
        mockCurrentIndex = 0;
        await fireAction('decrement');

        expect(mockSnapToIndex.mock.calls).toEqual([[LAST_INDEX], [0]]);
    });
});

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FilterModal, FilterOptions } from '../FilterModal';

jest.mock('@expo/vector-icons', () => ({ FontAwesome: () => null }));
jest.mock('@react-native-community/slider', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    const MockSlider = (props: Record<string, unknown>) => <MockView {...props} />;
    return { __esModule: true, default: MockSlider };
});
jest.mock('../../utils/haptics', () => ({ hapticLight: jest.fn() }));

const APPLIED: FilterOptions = { minRating: 3, minReviews: 0, maxPrice: 4 };

function modal(visible: boolean, onApply = jest.fn()) {
    return <FilterModal visible={visible} onClose={jest.fn()} onApply={onApply} initialFilters={APPLIED} />;
}

async function dragRatingTo(value: number) {
    const slider = screen.getByLabelText('Minimum rating');
    await fireEvent(slider, 'valueChange', value);
    await fireEvent(slider, 'slidingComplete', value);
}

describe('FilterModal', () => {
    it('should show the applied filters again when reopened after closing without applying', async () => {
        const { rerender } = await render(modal(true));
        await dragRatingTo(5);
        expect(screen.getByText('5 stars or more')).toBeOnTheScreen();

        await rerender(modal(false));
        await rerender(modal(true));

        expect(screen.getByText('3 stars or more')).toBeOnTheScreen();
    });

    it('should leave the applied filters unchanged when Reset is followed by closing', async () => {
        const onApply = jest.fn();
        const { rerender } = await render(modal(true, onApply));
        await fireEvent.press(screen.getByText('Reset'));
        expect(screen.getByText('0 stars or more')).toBeOnTheScreen();

        await rerender(modal(false, onApply));
        await rerender(modal(true, onApply));

        expect(onApply).not.toHaveBeenCalled();
        expect(screen.getByText('3 stars or more')).toBeOnTheScreen();
    });

    it('should keep draft edits while open when the parent re-renders with an equal filters object', async () => {
        const { rerender } = await render(modal(true));
        await dragRatingTo(4);

        await rerender(
            <FilterModal visible onClose={jest.fn()} onApply={jest.fn()} initialFilters={{ ...APPLIED }} />
        );

        expect(screen.getByText('4 stars or more')).toBeOnTheScreen();
    });

    it('should apply the draft filters when Apply is pressed', async () => {
        const onApply = jest.fn();
        await render(modal(true, onApply));
        await dragRatingTo(4);

        await fireEvent.press(screen.getByText('Apply Filters'));

        expect(onApply).toHaveBeenCalledWith({ ...APPLIED, minRating: 4 });
    });
});

import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FilterModal, FilterOptions } from '../FilterModal';
import { AA_SMALL_TEXT, renderedTextContrast } from '../../test-utils/contrast';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));
jest.mock('@react-native-community/slider', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    const MockSlider = (props: Record<string, unknown>) => <MockView {...props} />;
    return { __esModule: true, default: MockSlider };
});
jest.mock('../../utils/haptics', () => ({ hapticLight: jest.fn() }));

const APPLIED: FilterOptions = { minRating: 3, minReviews: 0, maxPrice: 4 };
const FRAME = { x: 0, y: 0, width: 390, height: 844 };
const HOME_INDICATOR_INSET = 34;

interface ModalOptions {
    visible?: boolean;
    onApply?: (filters: FilterOptions) => void;
    onClose?: () => void;
    initialFilters?: FilterOptions;
    bottomInset?: number;
}

function modal({
    visible = true,
    onApply = jest.fn(),
    onClose = jest.fn(),
    initialFilters = APPLIED,
    bottomInset = HOME_INDICATOR_INSET,
}: ModalOptions = {}) {
    return (
        <SafeAreaProvider initialMetrics={{ frame: FRAME, insets: { top: 0, left: 0, right: 0, bottom: bottomInset } }}>
            <FilterModal visible={visible} onClose={onClose} onApply={onApply} initialFilters={initialFilters} />
        </SafeAreaProvider>
    );
}

async function drag(label: string, value: number) {
    const slider = screen.getByLabelText(label);
    await fireEvent(slider, 'valueChange', value);
    await fireEvent(slider, 'slidingComplete', value);
}

const applyButton = () => screen.getByRole('button', { name: 'Apply Filters' });

describe('FilterModal', () => {
    describe('drafts', () => {
        it('should show the applied filters again when reopened after closing without applying', async () => {
            const { rerender } = await render(modal());
            await drag('Minimum rating', 5);
            expect(screen.getByText('5 stars or more')).toBeOnTheScreen();

            await rerender(modal({ visible: false }));
            await rerender(modal());

            expect(screen.getByText('3 stars or more')).toBeOnTheScreen();
        });

        it('should leave the applied filters unchanged when Reset is followed by closing', async () => {
            const onApply = jest.fn();
            const { rerender } = await render(modal({ onApply }));
            await fireEvent.press(screen.getByText('Reset'));
            expect(screen.getByText('0 stars or more')).toBeOnTheScreen();

            await rerender(modal({ visible: false, onApply }));
            await rerender(modal({ onApply }));

            expect(onApply).not.toHaveBeenCalled();
            expect(screen.getByText('3 stars or more')).toBeOnTheScreen();
        });

        it('should keep draft edits while open when the parent re-renders with an equal filters object', async () => {
            const { rerender } = await render(modal());
            await drag('Minimum rating', 4);

            await rerender(modal({ initialFilters: { ...APPLIED } }));

            expect(screen.getByText('4 stars or more')).toBeOnTheScreen();
        });

        it('should apply the draft filters when Apply is pressed', async () => {
            const onApply = jest.fn();
            await render(modal({ onApply }));
            await drag('Minimum rating', 4);

            await fireEvent.press(applyButton());

            expect(onApply).toHaveBeenCalledWith({ ...APPLIED, minRating: 4 });
        });
    });

    describe('sliders', () => {
        it('should apply a rating changed without a drag gesture, as screen-reader adjustments are', async () => {
            const onApply = jest.fn();
            await render(modal({ onApply }));

            await fireEvent(screen.getByLabelText('Minimum rating'), 'valueChange', 4);
            await fireEvent.press(applyButton());

            expect(onApply).toHaveBeenCalledWith({ ...APPLIED, minRating: 4 });
        });

        it('should apply the maximum price chosen on the price slider', async () => {
            const onApply = jest.fn();
            await render(modal({ onApply }));

            await drag('Maximum price level', 2);
            await fireEvent.press(applyButton());

            expect(onApply).toHaveBeenCalledWith({ ...APPLIED, maxPrice: 2 });
        });

        it('should describe the rating slider value to screen readers', async () => {
            await render(modal());
            await drag('Minimum rating', 1);

            expect(screen.getByLabelText('Minimum rating')).toHaveProp('accessibilityValue', {
                min: 0,
                max: 5,
                now: 1,
                text: '1 star or more',
            });
        });

        it('should describe the price slider value to screen readers', async () => {
            await render(modal());

            expect(screen.getByLabelText('Maximum price level')).toHaveProp('accessibilityValue', {
                min: 1,
                max: 4,
                now: 4,
                text: '4 of 4',
            });
        });
    });

    describe('minimum reviews', () => {
        it('should label the review count field', async () => {
            await render(modal());

            expect(screen.getByLabelText('Minimum number of reviews')).toBeOnTheScreen();
        });

        it('should disable Apply and explain why when the review count is negative', async () => {
            const onApply = jest.fn();
            await render(modal({ onApply }));

            await fireEvent.changeText(screen.getByLabelText('Minimum number of reviews'), '-3');
            await fireEvent.press(applyButton());

            expect(applyButton()).toBeDisabled();
            expect(screen.getByText('Please enter a valid number (0 or greater)')).toBeOnTheScreen();
            expect(onApply).not.toHaveBeenCalled();
        });

        it('should enable Apply again once the review count is valid', async () => {
            const onApply = jest.fn();
            await render(modal({ onApply }));
            const field = screen.getByLabelText('Minimum number of reviews');

            await fireEvent.changeText(field, '-3');
            await fireEvent.changeText(field, '12');
            await fireEvent.press(applyButton());

            expect(applyButton()).toBeEnabled();
            expect(onApply).toHaveBeenCalledWith({ ...APPLIED, minReviews: 12 });
        });
    });

    describe('accessibility', () => {
        it('should close from a labelled button at least 44pt square', async () => {
            const onClose = jest.fn();
            await render(modal({ onClose }));
            const close = screen.getByRole('button', { name: 'Close filters' });

            await fireEvent.press(close);

            const { minWidth, minHeight } = StyleSheet.flatten(close.props.style);
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(minWidth).toBeGreaterThanOrEqual(44);
            expect(minHeight).toBeGreaterThanOrEqual(44);
        });

        it('should announce the title as a header', async () => {
            await render(modal());

            expect(screen.getByRole('header', { name: 'Filter Restaurants' })).toBeOnTheScreen();
        });

        it('should keep each control reachable instead of grouping the sheet into one element', async () => {
            await render(modal());

            const groupingAncestors: unknown[] = [];
            for (let node = applyButton().parent; node; node = node.parent) {
                if (node.props.accessible === true) {
                    groupingAncestors.push(node.type);
                }
            }
            expect(groupingAncestors).toEqual([]);
        });

        it.each(['Filter Restaurants', '3 stars or more', 'reviews or more', 'Reset', 'Apply Filters'])(
            'should render "%s" with at least 4.5:1 contrast',
            async (text) => {
                await render(modal());

                expect(renderedTextContrast(screen.getByText(text))).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
            },
        );
    });

    describe('safe area', () => {
        it('should pad the sheet above the home indicator', async () => {
            await render(modal({ bottomInset: HOME_INDICATOR_INSET }));

            expect(screen.getByTestId('filter-sheet')).toHaveStyle({ paddingBottom: HOME_INDICATOR_INSET });
        });

        it('should keep its own bottom padding on devices without an inset', async () => {
            await render(modal({ bottomInset: 0 }));

            expect(screen.getByTestId('filter-sheet')).toHaveStyle({ paddingBottom: 20 });
        });
    });
});

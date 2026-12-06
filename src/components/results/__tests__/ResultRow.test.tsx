import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { COLORS } from '../../../constants';
import type { ParticipantTravel, Restaurant } from '../../../types';
import { ResultRow } from '../ResultRow';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../../test-utils/vectorIcons'));
jest.mock('expo-image', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    const localThumbnail = require('../../../../assets/placeholder-restaurant.png');
    return {
        Image: ({ source }: { source: unknown }) => (
            <MockView testID={source === localThumbnail ? 'local-thumbnail' : 'remote-thumbnail'} />
        ),
    };
});

const leg = (minutes: number | null): ParticipantTravel => ({
    minutes,
    durationText: null,
    distanceMeters: null,
    distanceText: null,
});

const CRAFT_BAR: Restaurant = {
    id: 'craft-bar',
    name: 'The Craft Bar',
    latitude: 37.78,
    longitude: -122.34,
    address: '1 Main St, San Francisco',
    rating: 4.6,
    totalRatings: 234,
    priceLevel: 3,
    types: ['bar'],
    photoUrls: ['https://example.com/photo.jpg'],
    isOpenNow: true,
    travel: [leg(14), leg(16)],
    maxTimeDifference: 2,
    averageTravelTime: 15,
    score: 1,
};

const ROW_LABEL =
    '1. The Craft Bar. Rated 4.6, 234 reviews. Price level 3 of 4. Bar. You, 14 minutes. Them, 16 minutes. 2 minutes apart';

const styleOf = (element: { props: { style?: unknown } }) => StyleSheet.flatten(element.props.style as never);

const renderRow = (props: Partial<React.ComponentProps<typeof ResultRow>> = {}) =>
    render(
        <ResultRow
            restaurant={CRAFT_BAR}
            rank={1}
            isSelected={false}
            isSaved={false}
            onPress={jest.fn()}
            onToggleSaved={jest.fn()}
            {...props}
        />,
    );

describe('ResultRow', () => {
    it('should show the rank, name, rating, details and travel split', async () => {
        await renderRow();

        expect(screen.getByText('1')).toBeTruthy();
        expect(screen.getByText('The Craft Bar')).toBeTruthy();
        expect(screen.getByText('4.6')).toBeTruthy();
        expect(screen.getByText('(234) · $$$ · Bar')).toBeTruthy();
        expect(screen.getByText('You 14 min')).toBeTruthy();
        expect(screen.getByTestId('local-thumbnail')).toBeOnTheScreen();
        expect(screen.queryByTestId('remote-thumbnail')).toBeNull();
    });

    it('should open the place when pressed', async () => {
        const onPress = jest.fn();
        await renderRow({ onPress });

        await fireEvent.press(screen.getByLabelText(ROW_LABEL));

        expect(onPress).toHaveBeenCalledWith(CRAFT_BAR);
    });

    it('should describe the whole row to screen readers as a button', async () => {
        await renderRow();

        const row = screen.getByLabelText(ROW_LABEL);
        expect(row.props.accessibilityRole).toBe('button');
        expect(row.props.accessibilityHint).toBe('Opens place details');
    });

    it('should toggle saving from the heart without opening the place', async () => {
        const onPress = jest.fn();
        const onToggleSaved = jest.fn();
        await renderRow({ onPress, onToggleSaved });

        await fireEvent.press(screen.getByLabelText('Save The Craft Bar'));

        expect(onToggleSaved).toHaveBeenCalledWith('craft-bar');
        expect(onPress).not.toHaveBeenCalled();
    });

    it('should report whether the place is saved', async () => {
        const { rerender } = await renderRow();
        expect(screen.getByLabelText('Save The Craft Bar').props.accessibilityState).toEqual({ checked: false });

        await rerender(
            <ResultRow
                restaurant={CRAFT_BAR}
                rank={1}
                isSelected={false}
                isSaved
                onPress={jest.fn()}
                onToggleSaved={jest.fn()}
            />,
        );

        expect(screen.getByLabelText('Save The Craft Bar').props.accessibilityState).toEqual({ checked: true });
        expect(screen.getByTestId('icon-heart')).toBeTruthy();
    });

    it('should give the heart a full-size touch target', async () => {
        await renderRow();

        const heart = styleOf(screen.getByLabelText('Save The Craft Bar'));
        expect(heart.width).toBeGreaterThanOrEqual(44);
        expect(heart.height).toBeGreaterThanOrEqual(44);
    });

    it('should highlight the selected row and its rank badge', async () => {
        await renderRow({ isSelected: true });

        expect(styleOf(screen.getByTestId('result-row')).backgroundColor).toBe(COLORS.SELECTED_ROW);
        expect(styleOf(screen.getByTestId('rank-badge')).backgroundColor).toBe(COLORS.PRIMARY_STRONG);
        expect(styleOf(screen.getByText('1')).color).toBe(COLORS.WHITE);
        expect(screen.getByLabelText(ROW_LABEL).props.accessibilityState).toEqual({ selected: true });
    });

    it('should leave an unselected row and badge plain', async () => {
        await renderRow();

        expect(styleOf(screen.getByTestId('result-row')).backgroundColor).toBe(COLORS.SURFACE);
        expect(styleOf(screen.getByTestId('rank-badge')).backgroundColor).toBe(COLORS.WHITE);
        expect(styleOf(screen.getByText('1')).color).toBe(COLORS.TEXT);
    });

    it('should announce a prefix before the row label when given one', async () => {
        await renderRow({ accessibilityLabelPrefix: 'Selected place' });

        expect(screen.getByLabelText(`Selected place. ${ROW_LABEL}`)).toBeTruthy();
    });

    it('should report its laid-out height with its id', async () => {
        const onHeightChange = jest.fn();
        await renderRow({ onHeightChange });

        await fireEvent(screen.getByTestId('result-row'), 'layout', {
            nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 112 } },
        });

        expect(onHeightChange).toHaveBeenCalledWith('craft-bar', 112);
    });

    it('should hide the star when the rating is unknown', async () => {
        await renderRow({ restaurant: { ...CRAFT_BAR, rating: null } });

        expect(screen.queryByText('4.6')).toBeNull();
        expect(screen.queryByTestId('rating-star')).toBeNull();
    });
});

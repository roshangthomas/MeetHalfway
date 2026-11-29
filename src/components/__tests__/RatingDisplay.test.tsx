import React from 'react';
import { View } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { RatingDisplay } from '../RatingDisplay';
import { COLORS } from '../../constants';
import { AA_SMALL_TEXT, renderedTextContrast } from '../../test-utils/contrast';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));

describe('RatingDisplay', () => {
    it('should read the rating and review count as one label', async () => {
        await render(<RatingDisplay rating={4.5} totalRatings={146} />);

        expect(screen.getByLabelText('Rated 4.5 out of 5, 146 reviews')).toBeOnTheScreen();
    });

    it('should use the singular for a single review', async () => {
        await render(<RatingDisplay rating={5} totalRatings={1} />);

        expect(screen.getByLabelText('Rated 5.0 out of 5, 1 review')).toBeOnTheScreen();
    });

    it('should leave the review count out of the label when the count is hidden', async () => {
        await render(<RatingDisplay rating={4.5} totalRatings={146} showCount={false} />);

        expect(screen.getByLabelText('Rated 4.5 out of 5')).toBeOnTheScreen();
    });

    it('should leave the review count out of the label when there are no reviews', async () => {
        await render(<RatingDisplay rating={4.5} totalRatings={0} />);

        expect(screen.getByLabelText('Rated 4.5 out of 5')).toBeOnTheScreen();
    });

    it('should render nothing without a rating', async () => {
        await render(<RatingDisplay totalRatings={146} />);

        expect(screen.toJSON()).toBeNull();
    });

    it.each([
        ['SURFACE', COLORS.SURFACE],
        ['BACKGROUND', COLORS.BACKGROUND],
    ])('should render the review count with at least 4.5:1 contrast on %s', async (_name, backgroundColor) => {
        await render(
            <View style={{ backgroundColor }}>
                <RatingDisplay rating={4.5} totalRatings={146} />
            </View>,
        );

        expect(renderedTextContrast(screen.getByText('(146)'))).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
    });
});

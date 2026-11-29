import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { FairnessBadge } from '../FairnessBadge';
import { AA_SMALL_TEXT, renderedTextContrast } from '../../test-utils/contrast';

const LEVELS = [
    [3, 'Very Fair'],
    [10, 'Somewhat Fair'],
    [25, 'Uneven'],
] as const;

describe('FairnessBadge', () => {
    it.each(LEVELS)('should label a %d-minute difference "%s"', async (maxTimeDifference, label) => {
        await render(<FairnessBadge maxTimeDifference={maxTimeDifference} />);
        expect(screen.getByText(label)).toBeTruthy();
    });

    it.each(LEVELS)('should tell screen readers a %d-minute difference is "%s"', async (maxTimeDifference, label) => {
        await render(<FairnessBadge maxTimeDifference={maxTimeDifference} />);

        expect(screen.getByLabelText(`Fairness: ${label}`)).toBeOnTheScreen();
    });

    it.each(LEVELS)('should render a %d-minute "%s" label with at least 4.5:1 contrast', async (maxTimeDifference, label) => {
        await render(<FairnessBadge maxTimeDifference={maxTimeDifference} />);

        expect(renderedTextContrast(screen.getByText(label))).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
    });

    it('should render nothing when the difference is unknown', async () => {
        const { toJSON } = await render(<FairnessBadge maxTimeDifference={null} />);
        expect(toJSON()).toBeNull();
    });
});

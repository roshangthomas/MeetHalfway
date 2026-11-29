import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { FairnessBadge } from '../FairnessBadge';

describe('FairnessBadge', () => {
    it.each([
        [3, 'Very Fair'],
        [10, 'Somewhat Fair'],
        [25, 'Uneven'],
    ])('should label a %d-minute difference "%s"', async (maxTimeDifference, label) => {
        await render(<FairnessBadge maxTimeDifference={maxTimeDifference} />);
        expect(screen.getByText(label)).toBeTruthy();
    });

    it('should render nothing when the difference is unknown', async () => {
        const { toJSON } = await render(<FairnessBadge maxTimeDifference={null} />);
        expect(toJSON()).toBeNull();
    });
});

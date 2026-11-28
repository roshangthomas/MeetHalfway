import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { FairnessBadge } from '../FairnessBadge';

describe('FairnessBadge', () => {
    it.each([
        [3, 'Very Fair'],
        [10, 'Somewhat Fair'],
        [25, 'Uneven'],
    ])('should label a %d-minute difference "%s"', (maxTimeDifference, label) => {
        render(<FairnessBadge maxTimeDifference={maxTimeDifference} />);
        expect(screen.getByText(label)).toBeTruthy();
    });

    it('should render nothing when the difference is unknown', () => {
        const { toJSON } = render(<FairnessBadge maxTimeDifference={null} />);
        expect(toJSON()).toBeNull();
    });
});

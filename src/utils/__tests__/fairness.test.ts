import { getFairnessLevel } from '../fairness';

describe('getFairnessLevel', () => {
    it.each([
        [0, 'very-fair'],
        [5, 'very-fair'],
        [6, 'fair'],
        [15, 'fair'],
        [16, 'uneven'],
        [90, 'uneven'],
    ] as const)('should rate a %d-minute difference as %s', (maxTimeDifference, level) => {
        expect(getFairnessLevel({ maxTimeDifference })).toBe(level);
    });

    it('should be unknown when the difference is unknown', () => {
        expect(getFairnessLevel({ maxTimeDifference: null })).toBe('unknown');
    });
});

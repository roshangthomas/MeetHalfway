import { computeSplit, FAIR_GAP_MAX_MINUTES, splitAccessibilityLabel, splitMinuteLabels } from '../split';

const travel = (...minutes: (number | null)[]) => minutes.map((value) => ({ minutes: value }));

describe('computeSplit', () => {
    it('should call 14 and 16 minutes "2 min apart" and fair', () => {
        const split = computeSplit(travel(14, 16));

        expect(split.gapMinutes).toBe(2);
        expect(split.gapLabel).toBe('2 min apart');
        expect(split.isFair).toBe(true);
        expect(split.isEven).toBe(false);
    });

    it('should call 15 and 15 minutes an even split', () => {
        const split = computeSplit(travel(15, 15));

        expect(split.gapMinutes).toBe(0);
        expect(split.gapLabel).toBe('Even split');
        expect(split.isEven).toBe(true);
        expect(split.isFair).toBe(true);
    });

    it('should not call 12 and 19 minutes fair', () => {
        const split = computeSplit(travel(12, 19));

        expect(split.gapMinutes).toBe(7);
        expect(split.gapLabel).toBe('7 min apart');
        expect(split.isFair).toBe(false);
    });

    it('should treat a gap of exactly the fair limit as fair', () => {
        expect(computeSplit(travel(10, 10 + FAIR_GAP_MAX_MINUTES)).isFair).toBe(true);
        expect(computeSplit(travel(10, 11 + FAIR_GAP_MAX_MINUTES)).isFair).toBe(false);
    });

    it('should size segments by each person’s minutes in participant order', () => {
        expect(computeSplit(travel(14, 16)).segments).toEqual([
            { flex: 14, colorIndex: 0, known: true },
            { flex: 16, colorIndex: 1, known: true },
        ]);
    });

    it('should drop the gap and mark the segment unknown when any time is missing', () => {
        const split = computeSplit(travel(14, null));

        expect(split.gapMinutes).toBeNull();
        expect(split.gapLabel).toBeNull();
        expect(split.isEven).toBe(false);
        expect(split.isFair).toBe(false);
        expect(split.segments[1]).toEqual({ flex: 14, colorIndex: 1, known: false });
    });

    it('should give an unknown segment the average width of the known ones', () => {
        expect(computeSplit(travel(10, null, 20)).segments[1].flex).toBe(15);
    });

    it('should give equal widths when every time is unknown', () => {
        const flexes = computeSplit(travel(null, null)).segments.map((segment) => segment.flex);

        expect(flexes[0]).toBeGreaterThan(0);
        expect(flexes[0]).toBe(flexes[1]);
    });

    it('should keep a visible sliver for someone already at the venue', () => {
        expect(computeSplit(travel(0, 20)).segments[0].flex).toBeGreaterThan(0);
    });

    it('should measure the gap between the fastest and slowest of a group', () => {
        const split = computeSplit(travel(14, 16, 21, 18));

        expect(split.gapMinutes).toBe(7);
        expect(split.segments.map((segment) => segment.colorIndex)).toEqual([0, 1, 2, 3]);
    });

    it('should base the gap on the minutes people see, not fractions', () => {
        expect(computeSplit(travel(14.4, 15.6)).gapLabel).toBe('2 min apart');
        expect(computeSplit(travel(14.6, 15.4)).gapLabel).toBe('Even split');
    });

    it('should have no gap with fewer than two people', () => {
        expect(computeSplit(travel(14)).gapLabel).toBeNull();
        expect(computeSplit([]).segments).toEqual([]);
    });
});

describe('splitMinuteLabels', () => {
    it('should name both people for a pair', () => {
        expect(splitMinuteLabels(travel(14, 16))).toEqual(['You 14 min', 'Them 16 min']);
    });

    it('should name only the user in a group', () => {
        expect(splitMinuteLabels(travel(14, 16, 18))).toEqual(['You 14 min', '16 min', '18 min']);
    });

    it('should show a dash for an unknown time', () => {
        expect(splitMinuteLabels(travel(null, 16))).toEqual(['You —', 'Them 16 min']);
        expect(splitMinuteLabels(travel(14, null, 18))).toEqual(['You 14 min', '—', '18 min']);
    });
});

describe('splitAccessibilityLabel', () => {
    it('should read both people’s minutes and the gap for a pair', () => {
        expect(splitAccessibilityLabel(travel(14, 16))).toBe('You, 14 minutes. Them, 16 minutes. 2 minutes apart');
    });

    it('should read everyone in a group', () => {
        expect(splitAccessibilityLabel(travel(14, 16, 15))).toBe(
            'You, 14 minutes. Person 2, 16 minutes. Person 3, 15 minutes. 2 minutes apart',
        );
    });

    it('should read an even split', () => {
        expect(splitAccessibilityLabel(travel(15, 15))).toBe('You, 15 minutes. Them, 15 minutes. Even split');
    });

    it('should say when a time is unknown and leave out the gap', () => {
        expect(splitAccessibilityLabel(travel(14, null))).toBe('You, 14 minutes. Them, travel time unknown');
    });

    it('should use names when given', () => {
        expect(splitAccessibilityLabel(travel(1, 2), ['You', 'Sam'])).toBe('You, 1 minute. Sam, 2 minutes. 1 minute apart');
    });
});

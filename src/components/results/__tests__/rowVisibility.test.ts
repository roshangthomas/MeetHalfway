import { isRowFullyVisible, rowTopOffset, visibleListHeight } from '../rowVisibility';

describe('visibleListHeight', () => {
    it('should give the part of the sheet below its handle and header', () => {
        expect(visibleListHeight({ containerHeight: 1000, snapFraction: 0.5, handleHeight: 20, headerHeight: 130 })).toBe(350);
    });

    it('should never be negative', () => {
        expect(visibleListHeight({ containerHeight: 300, snapFraction: 0.3, handleHeight: 20, headerHeight: 130 })).toBe(0);
    });
});

describe('rowTopOffset', () => {
    const ids = ['a', 'b', 'c', 'd'];

    it('should add up the measured heights of the rows above', () => {
        expect(rowTopOffset(2, ids, new Map([['a', 100], ['b', 120]]), 105)).toBe(220);
    });

    it('should use the fallback height for rows not measured yet', () => {
        expect(rowTopOffset(3, ids, new Map([['b', 120]]), 105)).toBe(105 + 120 + 105);
    });

    it('should put the first row at the top', () => {
        expect(rowTopOffset(0, ids, new Map(), 105)).toBe(0);
    });
});

describe('isRowFullyVisible', () => {
    it('should accept a row that fits inside the visible list', () => {
        expect(isRowFullyVisible({ rowTop: 200, rowHeight: 100, listOffset: 0, visibleListHeight: 300 })).toBe(true);
    });

    it('should reject a row cut off by the bottom of the screen', () => {
        expect(isRowFullyVisible({ rowTop: 250, rowHeight: 100, listOffset: 0, visibleListHeight: 300 })).toBe(false);
    });

    it('should reject a row scrolled up out of view', () => {
        expect(isRowFullyVisible({ rowTop: 50, rowHeight: 100, listOffset: 100, visibleListHeight: 300 })).toBe(false);
    });

    it('should account for how far the list is scrolled', () => {
        expect(isRowFullyVisible({ rowTop: 350, rowHeight: 100, listOffset: 200, visibleListHeight: 300 })).toBe(true);
    });
});

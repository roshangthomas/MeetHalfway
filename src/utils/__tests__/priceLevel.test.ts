import { priceLevelFromApi, renderPriceLevelText } from '../priceLevel';

describe('renderPriceLevelText', () => {
    it('should render one dollar sign per level', () => {
        expect(renderPriceLevelText(2)).toBe('$$');
    });

    it('should cap the level at four dollar signs', () => {
        expect(renderPriceLevelText(7)).toBe('$$$$');
    });

    it('should render Free when the level is zero', () => {
        expect(renderPriceLevelText(0)).toBe('Free');
    });

    it('should render nothing when the level is unknown', () => {
        expect(renderPriceLevelText(null)).toBe('');
    });
});

describe('priceLevelFromApi', () => {
    it.each([
        ['PRICE_LEVEL_FREE', 0],
        ['PRICE_LEVEL_INEXPENSIVE', 1],
        ['PRICE_LEVEL_MODERATE', 2],
        ['PRICE_LEVEL_EXPENSIVE', 3],
        ['PRICE_LEVEL_VERY_EXPENSIVE', 4],
    ])('should map %s to %d', (level, expected) => {
        expect(priceLevelFromApi(level)).toBe(expected);
    });

    it.each([['PRICE_LEVEL_UNSPECIFIED'], ['SOMETHING_ELSE'], [undefined]])(
        'should map %s to null',
        (level) => {
            expect(priceLevelFromApi(level)).toBeNull();
        }
    );
});

import { renderPriceLevelText } from '../priceLevel';

describe('renderPriceLevelText', () => {
    it('should render one dollar sign per level', () => {
        expect(renderPriceLevelText(2)).toBe('$$');
    });

    it('should cap the level at four dollar signs', () => {
        expect(renderPriceLevelText(7)).toBe('$$$$');
    });

    it('should render nothing when the level is unknown', () => {
        expect(renderPriceLevelText(undefined)).toBe('');
    });
});

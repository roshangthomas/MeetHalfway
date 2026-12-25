import { formatAddressForDisplay, getPlaceIcon, getSpecificType } from '../formatting';

describe('formatAddressForDisplay', () => {
    it('should return "Current Location" when the address is null', () => {
        expect(formatAddressForDisplay(null)).toBe('Current Location');
    });

    it('should keep only the last three parts when the address has three or more parts', () => {
        expect(formatAddressForDisplay('1 Main St, Suite 2, Springfield, IL 62701, USA')).toBe(
            'Springfield, IL 62701, USA'
        );
    });

    it('should return the address unchanged when it has fewer than three parts', () => {
        expect(formatAddressForDisplay('Springfield, IL')).toBe('Springfield, IL');
    });
});

describe('getSpecificType', () => {
    it('should skip generic types and use a friendly name when one exists', () => {
        expect(getSpecificType(['point_of_interest', 'meal_takeaway'])).toBe('Takeout');
    });

    it('should title-case an unmapped type', () => {
        expect(getSpecificType(['establishment', 'ice_cream_shop'])).toBe('Ice Cream Shop');
    });

    it('should return null when only generic types are present', () => {
        expect(getSpecificType(['point_of_interest', 'establishment'])).toBeNull();
    });
});

describe('getPlaceIcon', () => {
    it.each([
        [['park'], 'leaf'],
        [['shopping_mall', 'point_of_interest'], 'bag-handle'],
        [['sushi_restaurant', 'bar', 'restaurant'], 'restaurant'],
        [['wine_bar', 'restaurant'], 'wine'],
    ])('should use the first recognised type of %j', (types, icon) => {
        expect(getPlaceIcon(types)).toBe(icon);
    });

    it('should fall back to a pin when no type is recognised', () => {
        expect(getPlaceIcon(['point_of_interest', 'barber_shop'])).toBe('location');
        expect(getPlaceIcon([])).toBe('location');
    });
});

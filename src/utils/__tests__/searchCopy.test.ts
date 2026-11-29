import {
    categoriesLabel,
    formatMinutes,
    homeTitle,
    modeAndCategoriesLine,
    participantLabel,
    participantsSummary,
    searchSubtitle,
} from '../searchCopy';

describe('homeTitle', () => {
    it('should address two people when there is one other person', () => {
        expect(homeTitle(1)).toBe('Where are you two meeting?');
    });

    it('should address the group when there are three others', () => {
        expect(homeTitle(3)).toBe('Where are you all meeting?');
    });

    it('should address the group as soon as a second other person is added', () => {
        expect(homeTitle(2)).toBe('Where are you all meeting?');
    });
});

describe('participantsSummary', () => {
    it('should read "You and Them" for one other person', () => {
        expect(participantsSummary(1)).toBe('You and Them');
    });

    it('should count the others when there are three', () => {
        expect(participantsSummary(3)).toBe('You and 3 others');
    });
});

describe('participantLabel', () => {
    it('should call the user "You"', () => {
        expect(participantLabel(0, 2)).toBe('You');
        expect(participantLabel(0, 4)).toBe('You');
    });

    it('should call the only other person "Them"', () => {
        expect(participantLabel(1, 2)).toBe('Them');
    });

    it('should number the others in a group', () => {
        expect(participantLabel(1, 4)).toBe('Person 2');
        expect(participantLabel(3, 4)).toBe('Person 4');
    });
});

describe('categoriesLabel', () => {
    it('should join category labels in their standard order, whatever the selection order', () => {
        expect(categoriesLabel(['bar', 'restaurant'])).toBe('Restaurants, Bars');
    });

    it('should list a category once even if selected twice', () => {
        expect(categoriesLabel(['cafe', 'cafe'])).toBe('Coffee Shops');
    });
});

describe('modeAndCategoriesLine', () => {
    it('should show the mode label and the categories', () => {
        expect(modeAndCategoriesLine('driving', ['restaurant', 'bar'])).toBe('Drive · Restaurants, Bars');
    });

    it('should use each travel mode label', () => {
        expect(modeAndCategoriesLine('walking', ['park'])).toBe('Walk · Parks');
        expect(modeAndCategoriesLine('bicycling', ['park'])).toBe('Bike · Parks');
        expect(modeAndCategoriesLine('transit', ['park'])).toBe('Transit · Parks');
    });

    it('should show only the mode when no categories are given', () => {
        expect(modeAndCategoriesLine('driving', [])).toBe('Drive');
    });
});

describe('searchSubtitle', () => {
    it('should name both places by their first address part and the travel mode for one other person', () => {
        expect(searchSubtitle('2145 Mission St, San Francisco, CA, USA', ['Lake Merritt, Oakland'], 'driving')).toBe(
            '2145 Mission St and Lake Merritt, by car',
        );
    });

    it('should list every place for three others', () => {
        expect(
            searchSubtitle('2145 Mission St, San Francisco', ['Lake Merritt, Oakland', 'Berkeley, CA', 'Daly City'], 'transit'),
        ).toBe('2145 Mission St, Lake Merritt, Berkeley and Daly City, by transit');
    });

    it('should phrase each travel mode', () => {
        expect(searchSubtitle('A', ['B'], 'walking')).toBe('A and B, on foot');
        expect(searchSubtitle('A', ['B'], 'bicycling')).toBe('A and B, by bike');
    });

    it('should call a blank user address the current location', () => {
        expect(searchSubtitle('  ', ['Lake Merritt, Oakland'], 'driving')).toBe('Current location and Lake Merritt, by car');
    });

    it('should leave out blank addresses of others', () => {
        expect(searchSubtitle('A', ['B', ' '], 'driving')).toBe('A and B, by car');
    });
});

describe('formatMinutes', () => {
    it('should show whole minutes', () => {
        expect(formatMinutes(14)).toBe('14 min');
        expect(formatMinutes(14.6)).toBe('15 min');
    });

    it('should show a dash when the time is unknown', () => {
        expect(formatMinutes(null)).toBe('—');
    });

    it('should never show negative minutes', () => {
        expect(formatMinutes(-2)).toBe('0 min');
    });
});

import { COLORS, PARTICIPANT_COLORS, PARTICIPANT_TEXT_COLORS } from '..';

/** WCAG 2.x relative luminance of a #RRGGBB colour. */
const relativeLuminance = (hex: string): number => {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!match) {
        throw new Error(`Expected a #RRGGBB colour, got ${hex}`);
    }
    const [red, green, blue] = match.slice(1).map((channel) => {
        const value = parseInt(channel, 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** WCAG 2.x contrast ratio between two #RRGGBB colours (1–21). */
const contrastRatio = (first: string, second: string): number => {
    const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
};

/** AA for text under 18.66px bold / 24px regular. All text pairs below include such sizes. */
const AA_SMALL_TEXT = 4.5;

describe('contrastRatio', () => {
    it('should give 21:1 for black on white', () => {
        expect(contrastRatio(COLORS.BLACK, COLORS.WHITE)).toBeCloseTo(21, 5);
    });

    it('should match the published ratio for #757575 on white', () => {
        expect(contrastRatio('#757575', '#FFFFFF')).toBeCloseTo(4.61, 2);
    });
});

interface TextPair {
    text: string;
    background: string;
    name: string;
}

const pair = (textName: string, text: string, backgroundName: string, background: string): TextPair => ({
    text,
    background,
    name: `${textName} on ${backgroundName}`,
});

const participantPairs = (backgroundName: string, background: string): TextPair[] =>
    PARTICIPANT_TEXT_COLORS.map((text, index) => pair(`PARTICIPANT_TEXT_COLORS[${index}]`, text, backgroundName, background));

/**
 * Every text/background pair the redesigned Home, Loading and Results screens use.
 * Small coloured text uses the *_TEXT tokens; the design's PRIMARY, SUCCESS and
 * participant colours stay for fills, dots and bars only.
 */
const REDESIGN_TEXT_PAIRS: TextPair[] = [
    // White surfaces: sheets, cards, the summary bar, unselected result rows.
    pair('TEXT', COLORS.TEXT, 'SURFACE', COLORS.SURFACE),
    pair('TEXT_SECONDARY', COLORS.TEXT_SECONDARY, 'SURFACE', COLORS.SURFACE),
    // Result rows use the tint-safe grey whether or not the row is highlighted.
    pair('TEXT_SECONDARY_ON_TINT', COLORS.TEXT_SECONDARY_ON_TINT, 'SURFACE', COLORS.SURFACE),
    pair('PRIMARY_TEXT', COLORS.PRIMARY_TEXT, 'SURFACE', COLORS.SURFACE),
    pair('SUCCESS_TEXT', COLORS.SUCCESS_TEXT, 'SURFACE', COLORS.SURFACE),
    ...participantPairs('SURFACE', COLORS.SURFACE),
    // White text on fills: primary button, selected pin, rank badge; active sort chip.
    pair('WHITE', COLORS.WHITE, 'PRIMARY_STRONG', COLORS.PRIMARY_STRONG),
    pair('WHITE', COLORS.WHITE, 'TEXT', COLORS.TEXT),
    // Home: location errors and the Android approximate-location banner.
    pair('ERROR', COLORS.ERROR, 'SURFACE', COLORS.SURFACE),
    pair('WARNING_BANNER_TEXT', COLORS.WARNING_BANNER_TEXT, 'WARNING_BANNER_BG', COLORS.WARNING_BANNER_BG),
    // Home route block.
    pair('TEXT', COLORS.TEXT, 'BACKGROUND', COLORS.BACKGROUND),
    pair('TEXT_SECONDARY_ON_TINT', COLORS.TEXT_SECONDARY_ON_TINT, 'BACKGROUND', COLORS.BACKGROUND),
    pair('PRIMARY_TEXT', COLORS.PRIMARY_TEXT, 'BACKGROUND', COLORS.BACKGROUND),
    // Highlighted result row.
    pair('TEXT', COLORS.TEXT, 'SELECTED_ROW', COLORS.SELECTED_ROW),
    pair('TEXT_SECONDARY_ON_TINT', COLORS.TEXT_SECONDARY_ON_TINT, 'SELECTED_ROW', COLORS.SELECTED_ROW),
    pair('PRIMARY_TEXT', COLORS.PRIMARY_TEXT, 'SELECTED_ROW', COLORS.SELECTED_ROW),
    pair('SUCCESS_TEXT', COLORS.SUCCESS_TEXT, 'SELECTED_ROW', COLORS.SELECTED_ROW),
    ...participantPairs('SELECTED_ROW', COLORS.SELECTED_ROW),
];

describe('redesign text colours', () => {
    it.each(REDESIGN_TEXT_PAIRS)('should give $name at least 4.5:1', ({ text, background }) => {
        expect(contrastRatio(text, background)).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
    });

    it('should have a text colour for every participant colour', () => {
        expect(PARTICIPANT_TEXT_COLORS).toHaveLength(PARTICIPANT_COLORS.length);
    });

    it('should use the primary text colour for the user, matching the user’s blue dot', () => {
        expect(PARTICIPANT_TEXT_COLORS[0]).toBe(COLORS.PRIMARY_TEXT);
    });
});

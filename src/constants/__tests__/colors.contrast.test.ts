import { COLORS, PARTICIPANT_COLORS, PARTICIPANT_TEXT_COLORS } from '..';
import { AA_LARGE_TEXT, AA_SMALL_TEXT, contrastRatio } from '../../test-utils/contrast';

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

/**
 * Every text/background pair the shared components (FilterModal, RatingDisplay,
 * FairnessBadge, ErrorBoundary, OfflineNotice, LoadingOverlay, AnimatedSplash) use.
 */
const COMPONENT_TEXT_PAIRS: Record<string, TextPair[]> = {
    // Sheet on BACKGROUND: title and labels, slider value and field label, validation
    // error, Reset; white Apply label on its fill.
    FilterModal: [
        pair('TEXT', COLORS.TEXT, 'BACKGROUND', COLORS.BACKGROUND),
        pair('TEXT_SECONDARY_ON_TINT', COLORS.TEXT_SECONDARY_ON_TINT, 'BACKGROUND', COLORS.BACKGROUND),
        pair('ERROR', COLORS.ERROR, 'BACKGROUND', COLORS.BACKGROUND),
        pair('PRIMARY_TEXT', COLORS.PRIMARY_TEXT, 'BACKGROUND', COLORS.BACKGROUND),
        pair('WHITE', COLORS.WHITE, 'PRIMARY_STRONG', COLORS.PRIMARY_STRONG),
    ],
    // Rating and review count, on white cards or the BACKGROUND screen.
    RatingDisplay: [
        pair('TEXT', COLORS.TEXT, 'SURFACE', COLORS.SURFACE),
        pair('TEXT', COLORS.TEXT, 'BACKGROUND', COLORS.BACKGROUND),
        pair('TEXT_SECONDARY_ON_TINT', COLORS.TEXT_SECONDARY_ON_TINT, 'SURFACE', COLORS.SURFACE),
        pair('TEXT_SECONDARY_ON_TINT', COLORS.TEXT_SECONDARY_ON_TINT, 'BACKGROUND', COLORS.BACKGROUND),
    ],
    // White label on each level's fill.
    FairnessBadge: [
        pair('WHITE', COLORS.WHITE, 'SUCCESS_TEXT', COLORS.SUCCESS_TEXT),
        pair('WHITE', COLORS.WHITE, 'WARNING_TEXT', COLORS.WARNING_TEXT),
        pair('WHITE', COLORS.WHITE, 'ERROR', COLORS.ERROR),
    ],
    // Full-screen fallback on BACKGROUND: title, body, outlined Go to Home; Try Again fill.
    ErrorBoundary: [
        pair('TEXT', COLORS.TEXT, 'BACKGROUND', COLORS.BACKGROUND),
        pair('TEXT_SECONDARY_ON_TINT', COLORS.TEXT_SECONDARY_ON_TINT, 'BACKGROUND', COLORS.BACKGROUND),
        pair('PRIMARY_TEXT', COLORS.PRIMARY_TEXT, 'BACKGROUND', COLORS.BACKGROUND),
        pair('WHITE', COLORS.WHITE, 'PRIMARY_STRONG', COLORS.PRIMARY_STRONG),
    ],
    OfflineNotice: [
        pair('WHITE', COLORS.WHITE, 'OFFLINE_BG', COLORS.OFFLINE_BG),
        pair('OFFLINE_TEXT_SECONDARY', COLORS.OFFLINE_TEXT_SECONDARY, 'OFFLINE_BG', COLORS.OFFLINE_BG),
    ],
    LoadingOverlay: [
        pair('TEXT', COLORS.TEXT, 'SURFACE', COLORS.SURFACE),
        pair('WHITE', COLORS.WHITE, 'PRIMARY_STRONG', COLORS.PRIMARY_STRONG),
    ],
    AnimatedSplash: [pair('TEXT', COLORS.TEXT, 'WHITE', COLORS.WHITE)],
    // Detail and location screens: outlined closed badge and error text on white or
    // BACKGROUND, today's hours row on the PRIMARY_LIGHT tint, and the dark label on
    // the permission-denied warning button.
    Screens: [
        pair('ERROR', COLORS.ERROR, 'SURFACE', COLORS.SURFACE),
        pair('ERROR', COLORS.ERROR, 'BACKGROUND', COLORS.BACKGROUND),
        pair('SUCCESS_TEXT', COLORS.SUCCESS_TEXT, 'SURFACE', COLORS.SURFACE),
        pair('TEXT', COLORS.TEXT, 'PRIMARY_LIGHT', COLORS.PRIMARY_LIGHT),
        pair('TEXT', COLORS.TEXT, 'WARNING', COLORS.WARNING),
    ],
};

/** Text of at least 18.66px bold or 24px regular, where AA asks for 3:1. */
const COMPONENT_LARGE_TEXT_PAIRS: Record<string, TextPair[]> = {
    // 24px bold app name.
    AnimatedSplash: [pair('PRIMARY', COLORS.PRIMARY, 'WHITE', COLORS.WHITE)],
};

describe('shared component text colours', () => {
    describe.each(Object.entries(COMPONENT_TEXT_PAIRS))('%s', (_component, pairs) => {
        it.each(pairs)('should give $name at least 4.5:1', ({ text, background }) => {
            expect(contrastRatio(text, background)).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
        });
    });

    describe.each(Object.entries(COMPONENT_LARGE_TEXT_PAIRS))('%s large text', (_component, pairs) => {
        it.each(pairs)('should give $name at least 3:1', ({ text, background }) => {
            expect(contrastRatio(text, background)).toBeGreaterThanOrEqual(AA_LARGE_TEXT);
        });
    });
});

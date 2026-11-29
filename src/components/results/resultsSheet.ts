import { SPACING } from '../../constants';

/** Results sheet heights as a fraction of the screen: peek, default (half-open), nearly full. */
export const RESULTS_SNAP_FRACTIONS = [0.3, 0.54, 0.9];

/** The same heights in the form @gorhom/bottom-sheet takes ("30%", …). */
export const RESULTS_SNAP_POINTS = RESULTS_SNAP_FRACTIONS.map((fraction) => `${Math.round(fraction * 100)}%`);

/** The sheet opens at the middle snap point. */
export const RESULTS_DEFAULT_SNAP_INDEX = 1;

/** Only at the top snap point does the sheet let its list scroll. */
export const RESULTS_TOP_SNAP_INDEX = RESULTS_SNAP_FRACTIONS.length - 1;

/** Fraction of the screen the sheet covers at its default snap point (for map framing). */
export const RESULTS_DEFAULT_SHEET_FRACTION = RESULTS_SNAP_FRACTIONS[RESULTS_DEFAULT_SNAP_INDEX];

/** Sheet grabber geometry, shared by the handle and the row-visibility maths. */
export const RESULTS_SHEET_HANDLE = {
    PADDING_TOP: SPACING.SMALL + SPACING.XS / 2,
    PADDING_BOTTOM: SPACING.XS,
    GRABBER_WIDTH: 36,
    GRABBER_HEIGHT: 5,
    GRABBER_RADIUS: 3,
} as const;

export const RESULTS_SHEET_HANDLE_HEIGHT =
    RESULTS_SHEET_HANDLE.PADDING_TOP + RESULTS_SHEET_HANDLE.GRABBER_HEIGHT + RESULTS_SHEET_HANDLE.PADDING_BOTTOM;

export const SPACING = {
    XS: 4,
    SMALL: 8,
    MEDIUM: 16,
    LARGE: 20,
    XL: 24,
    XXL: 32,
} as const;

export const FONT_SIZES = {
    XS: 10,
    SMALL: 12,
    MEDIUM: 14,
    LARGE: 16,
    XL: 18,
    XXL: 24,
} as const;

export const BORDER_RADIUS = {
    SMALL: 4,
    MEDIUM: 8,
    LARGE: 12,
    XL: 16,
    XXL: 24,
    ROUND: 999,
} as const;

/**
 * Safe-area edges for screens under the native-stack header. The header already
 * covers the top inset; Android draws edge-to-edge, so screens pad the sides and
 * keep content and bottom bars above the system navigation bar.
 */
export const SCREEN_SAFE_AREA_EDGES = ['left', 'right', 'bottom'] as const;

/** Bottom sheets keep their own bottom padding, or use the inset when it is larger. */
export const SHEET_SAFE_AREA_EDGES = { bottom: 'maximum' } as const;

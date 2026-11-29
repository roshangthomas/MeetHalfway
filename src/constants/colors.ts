export const COLORS = {
    PRIMARY: '#4A80F0',
    PRIMARY_LIGHT: '#EEF2FD',
    SECONDARY: '#7D67EE',
    BACKGROUND: '#F8F9FA',
    SURFACE: '#FFFFFF',
    WHITE: '#FFFFFF',
    TEXT: '#212121',
    TEXT_SECONDARY: '#757575',
    ERROR: '#B00020',
    WARNING: '#F5A623',
    SUCCESS: '#4CAF50',
    GRAY_LIGHT: '#E0E0E0',
    GRAY: '#9E9E9E',
    BLACK: '#000000',
    SKELETON: '#EEEEEE',
    WARNING_BANNER_BG: '#FFF9C4',
    WARNING_BANNER_BORDER: '#FFD600',
    WARNING_BANNER_TEXT: '#5D4037',
    OPEN_BG: 'rgba(39, 174, 96, 0.2)',
    OPEN_TEXT: '#27AE60',
    CLOSED_BG: 'rgba(231, 76, 60, 0.2)',
    CLOSED_TEXT: '#E74C3C',
    OVERLAY: 'rgba(0, 0, 0, 0.5)',
    BORDER_LIGHT: 'rgba(0, 0, 0, 0.05)',
    OFFLINE_BG: '#b52424',
    /** Offline banner body text: white at 80% over OFFLINE_BG, flattened so its contrast can be checked. */
    OFFLINE_TEXT_SECONDARY: '#F0D3D3',
    HEART: '#FF385C',
    // Overlays on photos (ImageCarousel).
    /** Page dots for the photos not shown. */
    PHOTO_DOT_INACTIVE: 'rgba(255, 255, 255, 0.5)',
    /** Circle behind the save (heart) icon. */
    PHOTO_SCRIM: 'rgba(0, 0, 0, 0.3)',
    // Redesign (map-first Home/Loading/Results).
    /** Pulse ring around the user and midpoint markers. */
    PULSE_RING: 'rgba(74, 128, 240, 0.35)',
    /**
     * Fill behind white text (primary button, selected pins, rank badges). PRIMARY
     * with HSL lightness lowered just enough for 4.5:1 against white.
     */
    PRIMARY_STRONG: '#326FEE',
    /** Highlighted result row (selected or top of the list). */
    SELECTED_ROW: '#F5F8FE',
    // Small coloured text: the design hue with HSL lightness lowered just enough for
    // 4.5:1 on SURFACE, BACKGROUND and SELECTED_ROW. The design colours stay for fills.
    // Ratios are checked in src/constants/__tests__/colors.contrast.test.ts.
    /** PRIMARY (#4A80F0) for small text: links, "Change", "Edit", the user's minutes. */
    PRIMARY_TEXT: '#2A6AED',
    /** SUCCESS (#4CAF50) for small text: the fair-split gap label. */
    SUCCESS_TEXT: '#38813B',
    /**
     * WARNING (#F5A623) darkened the same way as SUCCESS_TEXT. Like the other *_TEXT
     * tokens it also passes as a fill behind white text (FairnessBadge).
     */
    WARNING_TEXT: '#9F6607',
    /** TEXT_SECONDARY (#757575, 4.3:1 on tints) for small text on BACKGROUND or SELECTED_ROW. */
    TEXT_SECONDARY_ON_TINT: '#727272',
} as const;

/**
 * Small-text versions of PARTICIPANT_COLORS (same order, same hues), for each
 * person's minutes under the travel split bar.
 */
export const PARTICIPANT_TEXT_COLORS = [
    '#2A6AED', // blue (user), = COLORS.PRIMARY_TEXT
    '#7159EC', // purple
    '#38813B', // green, = COLORS.SUCCESS_TEXT
    '#9F6607', // orange
    '#DE165A', // pink
] as const;

export type ColorKey = keyof typeof COLORS;

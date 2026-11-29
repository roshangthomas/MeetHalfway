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
    HEART: '#FF385C',
    // Redesign (map-first Home/Loading/Results).
    /** Pulse ring around the user and midpoint markers. */
    PULSE_RING: 'rgba(74, 128, 240, 0.35)',
    /**
     * Fill behind white text (primary button, selected pins, rank badges). PRIMARY
     * with HSL lightness lowered just enough for 4.5:1 against white.
     */
    PRIMARY_STRONG: '#326FEE',
} as const;

export type ColorKey = keyof typeof COLORS;

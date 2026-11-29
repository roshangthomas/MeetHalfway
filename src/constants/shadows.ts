import { COLORS } from './colors';

export const SHADOWS = {
    SMALL: {
        shadowColor: COLORS.TEXT,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
    },
    MEDIUM: {
        shadowColor: COLORS.TEXT,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 4,
    },
    /** Participant dots on the map: 0 1px 4px rgba(0,0,0,.3). */
    MAP_DOT: {
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.3,
        shadowRadius: 2,
        elevation: 2,
    },
    /** Numbered result pins: 0 2px 6px rgba(0,0,0,.25). */
    MAP_PIN: {
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3,
        elevation: 3,
    },
    /** Midpoint marker: 0 2px 8px rgba(0,0,0,.25). */
    MAP_MIDPOINT: {
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 4,
    },
} as const;

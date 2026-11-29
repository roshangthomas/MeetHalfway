import { StyleSheet } from 'react-native';
import { COLORS, FONT_SIZES, PARTICIPANT_COLORS, SHADOWS, SPACING } from '../../constants';

/** Marker geometry from the design handoff (points). */
export const MARKER_SIZES = {
    /** Participant dot: 14pt fill inside a 3pt white border. */
    DOT: 20,
    DOT_BORDER: 3,
    /** Pulse ring behind the user's dot. */
    DOT_PULSE_RING: 22,
    /** Midpoint: 28pt white disc with a 12pt dark centre; its pulse ring matches the disc. */
    MIDPOINT: 28,
    MIDPOINT_CENTER: 12,
    MIDPOINT_PULSE_RING: 28,
    /** Result pin: at least 30pt square, fully rounded, 2pt white border. */
    PIN: 30,
    PIN_BORDER: 2,
    PIN_PADDING_X: SPACING.XS,
} as const;

/** Route lines from each participant to the midpoint. */
export const ROUTE_LINE_WIDTH = 4;

/** Pulse ring: scales 0.6 → 2.4 while fading out, 1.8 s ease-out, looping. */
export const PULSE = {
    DURATION_MS: 1800,
    FROM_SCALE: 0.6,
    TO_SCALE: 2.4,
    FROM_OPACITY: 0.9,
    TO_OPACITY: 0,
    /** CSS `ease-out`. */
    EASING_BEZIER: [0, 0, 0.58, 1],
} as const;

/**
 * Android draws custom markers into a bitmap and only redraws while
 * `tracksViewChanges` is on. Static markers keep it on this long after mounting or
 * changing look, then turn it off so the map is not redrawing them every frame.
 */
export const MARKER_SETTLE_MS = 500;

/** Room around a static marker so its shadow is not clipped by the marker frame. */
const SHADOW_ROOM = SPACING.SMALL;

/** Smallest square frame that contains a pulse ring at its largest. */
export const pulseFrameSize = (ringSize: number): number => Math.ceil(ringSize * PULSE.TO_SCALE);

/** Puts the centre of the marker view on the coordinate. */
export const CENTER_ANCHOR = { x: 0.5, y: 0.5 } as const;

/** Draw order: selected pin above other pins, pins above participant dots. */
export const MARKER_Z_INDEX = {
    PARTICIPANT: 1,
    MIDPOINT: 2,
    PIN: 2,
    SELECTED_PIN: 3,
} as const;

/** Participant `index` → its PARTICIPANT_COLORS entry (wraps rather than going out of range). */
export const participantColor = (index: number): string => {
    const count = PARTICIPANT_COLORS.length;
    return PARTICIPANT_COLORS[((index % count) + count) % count];
};

export const markerStyles = StyleSheet.create({
    frame: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    dotFrame: {
        width: MARKER_SIZES.DOT + SHADOW_ROOM,
        height: MARKER_SIZES.DOT + SHADOW_ROOM,
    },
    dotPulseFrame: {
        width: pulseFrameSize(MARKER_SIZES.DOT_PULSE_RING),
        height: pulseFrameSize(MARKER_SIZES.DOT_PULSE_RING),
    },
    dot: {
        width: MARKER_SIZES.DOT,
        height: MARKER_SIZES.DOT,
        borderRadius: MARKER_SIZES.DOT / 2,
        borderWidth: MARKER_SIZES.DOT_BORDER,
        borderColor: COLORS.WHITE,
        ...SHADOWS.MAP_DOT,
    },
    midpointFrame: {
        width: MARKER_SIZES.MIDPOINT + SHADOW_ROOM,
        height: MARKER_SIZES.MIDPOINT + SHADOW_ROOM,
    },
    midpointPulseFrame: {
        width: pulseFrameSize(MARKER_SIZES.MIDPOINT_PULSE_RING),
        height: pulseFrameSize(MARKER_SIZES.MIDPOINT_PULSE_RING),
    },
    midpoint: {
        width: MARKER_SIZES.MIDPOINT,
        height: MARKER_SIZES.MIDPOINT,
        borderRadius: MARKER_SIZES.MIDPOINT / 2,
        backgroundColor: COLORS.WHITE,
        alignItems: 'center',
        justifyContent: 'center',
        ...SHADOWS.MAP_MIDPOINT,
    },
    midpointCenter: {
        width: MARKER_SIZES.MIDPOINT_CENTER,
        height: MARKER_SIZES.MIDPOINT_CENTER,
        borderRadius: MARKER_SIZES.MIDPOINT_CENTER / 2,
        backgroundColor: COLORS.TEXT,
    },
    pinFrame: {
        padding: SHADOW_ROOM / 2,
    },
    pin: {
        minWidth: MARKER_SIZES.PIN,
        height: MARKER_SIZES.PIN,
        paddingHorizontal: MARKER_SIZES.PIN_PADDING_X,
        borderRadius: MARKER_SIZES.PIN / 2,
        borderWidth: MARKER_SIZES.PIN_BORDER,
        borderColor: COLORS.WHITE,
        backgroundColor: COLORS.WHITE,
        alignItems: 'center',
        justifyContent: 'center',
        ...SHADOWS.MAP_PIN,
    },
    pinSelected: {
        backgroundColor: COLORS.PRIMARY_STRONG,
    },
    pinText: {
        fontSize: FONT_SIZES.MEDIUM,
        fontWeight: '700',
        color: COLORS.TEXT,
    },
    pinTextSelected: {
        color: COLORS.WHITE,
    },
});

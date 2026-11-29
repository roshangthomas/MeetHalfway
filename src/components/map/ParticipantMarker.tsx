import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Marker, type LatLng } from 'react-native-maps';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { CENTER_ANCHOR, MARKER_SIZES, MARKER_Z_INDEX, markerStyles, participantColor } from './mapMarkerStyles';
import { PulseRing } from './PulseRing';
import { useMarkerViewTracking } from './useMarkerViewTracking';

export interface ParticipantMarkerProps {
    coordinate: LatLng;
    /** Participant index (0 = the user); picks the PARTICIPANT_COLORS entry. */
    colorIndex: number;
    /** What a screen reader announces for this marker, e.g. "You" or "Them". */
    accessibilityLabel: string;
    /** Pulsing ring behind the dot (Home's user marker). Off when reduce motion is on. */
    isPulsing?: boolean;
}

/** 14pt participant-coloured dot with a 3pt white border, centred on the coordinate. */
export const ParticipantMarker = React.memo(function ParticipantMarker({
    coordinate,
    colorIndex,
    accessibilityLabel,
    isPulsing = false,
}: ParticipantMarkerProps) {
    const isReduceMotionEnabled = useReduceMotion();
    const isAnimating = isPulsing && !isReduceMotionEnabled;
    const color = participantColor(colorIndex);
    const tracksViewChanges = useMarkerViewTracking(`${color}:${isAnimating}`, isAnimating);
    const dotColorStyle = useMemo(() => ({ backgroundColor: color }), [color]);

    return (
        <Marker
            coordinate={coordinate}
            anchor={CENTER_ANCHOR}
            tracksViewChanges={tracksViewChanges}
            zIndex={MARKER_Z_INDEX.PARTICIPANT}
            accessibilityLabel={accessibilityLabel}
        >
            <View style={[markerStyles.frame, isAnimating ? markerStyles.dotPulseFrame : markerStyles.dotFrame]}>
                {isAnimating && <PulseRing size={MARKER_SIZES.DOT_PULSE_RING} />}
                <View testID="participant-dot" style={[markerStyles.dot, dotColorStyle]} />
            </View>
        </Marker>
    );
});

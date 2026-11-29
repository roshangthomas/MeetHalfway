import React from 'react';
import { View } from 'react-native';
import { Marker, type LatLng } from 'react-native-maps';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { CENTER_ANCHOR, MARKER_SIZES, MARKER_Z_INDEX, markerStyles } from './mapMarkerStyles';
import { PulseRing } from './PulseRing';
import { useMarkerViewTracking } from './useMarkerViewTracking';

export interface MidpointMarkerProps {
    coordinate: LatLng;
    /** What a screen reader announces, e.g. "Halfway point". */
    accessibilityLabel: string;
    /** Pulsing ring behind the marker while searching. Off when reduce motion is on. */
    isPulsing?: boolean;
}

/** 28pt white disc with a dark centre dot, centred on the search midpoint. */
export const MidpointMarker = React.memo(function MidpointMarker({
    coordinate,
    accessibilityLabel,
    isPulsing = false,
}: MidpointMarkerProps) {
    const isReduceMotionEnabled = useReduceMotion();
    const isAnimating = isPulsing && !isReduceMotionEnabled;
    const tracksViewChanges = useMarkerViewTracking(String(isAnimating), isAnimating);

    return (
        <Marker
            coordinate={coordinate}
            anchor={CENTER_ANCHOR}
            tracksViewChanges={tracksViewChanges}
            zIndex={MARKER_Z_INDEX.MIDPOINT}
            accessibilityLabel={accessibilityLabel}
        >
            <View style={[markerStyles.frame, isAnimating ? markerStyles.midpointPulseFrame : markerStyles.midpointFrame]}>
                {isAnimating && <PulseRing size={MARKER_SIZES.MIDPOINT_PULSE_RING} />}
                <View style={markerStyles.midpoint}>
                    <View style={markerStyles.midpointCenter} />
                </View>
            </View>
        </Marker>
    );
});

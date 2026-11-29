import React, { useCallback, useMemo } from 'react';
import { Text, View } from 'react-native';
import { Marker, type LatLng } from 'react-native-maps';
import { CENTER_ANCHOR, MARKER_Z_INDEX, markerStyles } from './mapMarkerStyles';
import { useMarkerViewTracking } from './useMarkerViewTracking';

export interface ResultPinProps {
    /** Place id; passed back to `onPress` and used as the marker identifier. */
    id: string;
    coordinate: LatLng;
    /** 1-based position in the current list order. */
    rank: number;
    /** Selected (or top) result: blue pin with white text, drawn above the others. */
    isSelected: boolean;
    /** What a screen reader announces, e.g. "1. The Craft Bar". */
    accessibilityLabel: string;
    onPress?: (id: string) => void;
}

/** Numbered result pin: white with dark text, or blue with white text when selected. */
export const ResultPin = React.memo(function ResultPin({
    id,
    coordinate,
    rank,
    isSelected,
    accessibilityLabel,
    onPress,
}: ResultPinProps) {
    const tracksViewChanges = useMarkerViewTracking(`${rank}:${isSelected}`, false);
    const accessibilityState = useMemo(() => ({ selected: isSelected }), [isSelected]);
    const handlePress = useCallback(() => onPress?.(id), [onPress, id]);

    return (
        <Marker
            identifier={id}
            coordinate={coordinate}
            anchor={CENTER_ANCHOR}
            tracksViewChanges={tracksViewChanges}
            zIndex={isSelected ? MARKER_Z_INDEX.SELECTED_PIN : MARKER_Z_INDEX.PIN}
            onPress={onPress ? handlePress : undefined}
            stopPropagation
            accessibilityLabel={accessibilityLabel}
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityState={accessibilityState}
        >
            <View style={markerStyles.pinFrame}>
                <View testID="result-pin" style={[markerStyles.pin, isSelected && markerStyles.pinSelected]}>
                    {/* Fixed-size map pin: the number is also in the accessibility label and the list. */}
                    <Text allowFontScaling={false} style={[markerStyles.pinText, isSelected && markerStyles.pinTextSelected]}>
                        {rank}
                    </Text>
                </View>
            </View>
        </Marker>
    );
});

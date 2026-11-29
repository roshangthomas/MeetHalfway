import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
    cancelAnimation,
    Easing,
    interpolate,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { COLORS } from '../../constants';
import { markerStyles, PULSE } from './mapMarkerStyles';

interface PulseRingProps {
    /** Ring diameter at scale 1 (points). */
    size: number;
}

const PULSE_EASING = Easing.bezier(...PULSE.EASING_BEZIER);

/**
 * Looping "radar" ring centred in its parent marker frame. Decorative: callers
 * render it only when reduce motion is off.
 */
export const PulseRing = React.memo(function PulseRing({ size }: PulseRingProps) {
    const progress = useSharedValue(0);

    useEffect(() => {
        progress.set(withRepeat(withTiming(1, { duration: PULSE.DURATION_MS, easing: PULSE_EASING }), -1, false));
        return () => cancelAnimation(progress);
    }, [progress]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: interpolate(progress.get(), [0, 1], [PULSE.FROM_OPACITY, PULSE.TO_OPACITY]),
        transform: [{ scale: interpolate(progress.get(), [0, 1], [PULSE.FROM_SCALE, PULSE.TO_SCALE]) }],
    }));

    const sizeStyle = useMemo(() => ({ width: size, height: size, borderRadius: size / 2 }), [size]);

    return (
        <View style={[StyleSheet.absoluteFill, markerStyles.frame]} pointerEvents="none">
            <Animated.View testID="pulse-ring" style={[styles.ring, sizeStyle, animatedStyle]} />
        </View>
    );
});

const styles = StyleSheet.create({
    ring: {
        backgroundColor: COLORS.PULSE_RING,
    },
});

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
    cancelAnimation,
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import type { SearchStepStatus } from '../../utils/searchProgress';

const ICON_BOX = 22;
const SPINNER_SIZE = 18;
const SPINNER_STROKE = 2.5;
const SPIN_DURATION_MS = 800;

/** 18pt ring with a blue arc, turning every 0.8 s; still when reduce motion is on. */
const Spinner = () => {
    const isReduceMotionEnabled = useReduceMotion();
    const turn = useSharedValue(0);

    useEffect(() => {
        if (isReduceMotionEnabled) {
            cancelAnimation(turn);
            return undefined;
        }
        turn.set(withRepeat(withTiming(1, { duration: SPIN_DURATION_MS, easing: Easing.linear }), -1, false));
        return () => cancelAnimation(turn);
    }, [isReduceMotionEnabled, turn]);

    const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 360}deg` }] }));

    return <Animated.View testID="step-active" style={[styles.ring, styles.spinner, spinStyle]} />;
};

/** Done: green check. Active: spinner. Pending: empty ring. */
export const StepStatusIcon = React.memo(function StepStatusIcon({ status }: { status: SearchStepStatus }) {
    return (
        <View style={styles.box}>
            {status === 'done' && (
                <Ionicons testID="step-done" name="checkmark-circle" size={ICON_BOX} color={COLORS.SUCCESS} />
            )}
            {status === 'active' && <Spinner />}
            {status === 'pending' && <View testID="step-pending" style={styles.ring} />}
        </View>
    );
});

const styles = StyleSheet.create({
    box: {
        width: ICON_BOX,
        height: ICON_BOX,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ring: {
        width: SPINNER_SIZE,
        height: SPINNER_SIZE,
        borderRadius: SPINNER_SIZE / 2,
        borderWidth: SPINNER_STROKE,
        borderColor: COLORS.GRAY_LIGHT,
    },
    spinner: {
        borderTopColor: COLORS.PRIMARY,
    },
});

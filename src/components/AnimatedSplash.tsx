import React, { useEffect } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import LottieView from 'lottie-react-native';
import { COLORS, SPACING, FONT_SIZES, SPLASH_COPY, Z_INDEX } from '../constants';

const DEFAULT_DURATION_MS = 1000;
const ANIMATION_SIZE = 150;
/** Plays the car animation faster than authored so it fits the short splash. */
const ANIMATION_SPEED = 1.5;

interface AnimatedSplashProps {
    message?: string;
    onAnimationFinish?: () => void;
    duration?: number;
}

export const AnimatedSplash = React.memo<AnimatedSplashProps>(({
    message = SPLASH_COPY.DEFAULT_MESSAGE,
    onAnimationFinish,
    duration = DEFAULT_DURATION_MS,
}) => {
    useEffect(() => {
        if (!onAnimationFinish) {
            return undefined;
        }
        const timer = setTimeout(onAnimationFinish, duration);
        return () => clearTimeout(timer);
    }, [onAnimationFinish, duration]);

    return (
        <View style={styles.container}>
            <Text style={styles.title}>{SPLASH_COPY.TITLE}</Text>
            <LottieView
                source={require('../assets/animations/car-loading.json')}
                autoPlay
                loop={false}
                style={styles.animation}
                speed={ANIMATION_SPEED}
            />
            <Text style={styles.message}>{message}</Text>
        </View>
    );
});

AnimatedSplash.displayName = 'AnimatedSplash';

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: COLORS.WHITE,
        zIndex: Z_INDEX.SPLASH,
    },
    // 24pt bold counts as large text, so PRIMARY (3.7:1 on white) meets AA.
    title: {
        fontSize: FONT_SIZES.XXL,
        fontWeight: 'bold',
        color: COLORS.PRIMARY,
        marginBottom: SPACING.LARGE,
    },
    animation: {
        width: ANIMATION_SIZE,
        height: ANIMATION_SIZE,
    },
    message: {
        marginTop: SPACING.LARGE,
        fontSize: FONT_SIZES.LARGE,
        color: COLORS.TEXT,
    },
});

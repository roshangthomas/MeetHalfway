import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, Platform, Animated, TouchableOpacity } from 'react-native';
import LottieView from 'lottie-react-native';
import {
    ACCESSIBILITY_LABELS,
    ACTION_LABELS,
    BORDER_RADIUS,
    COLORS,
    FONT_SIZES,
    INFO_MESSAGES,
    SPACING,
    Z_INDEX,
} from '../constants';

const TIMEOUT_MS = 30000;
const FADE_IN_MS = 200;
const FADE_OUT_MS = 150;
const ANIMATION_SIZE = 200;

interface LoadingOverlayProps {
    visible: boolean;
    onTimeout?: () => void;
}

/** Mounted only while visible, so the animation stops and the timeout restarts on every show. */
const LoadingContent: React.FC<Pick<LoadingOverlayProps, 'onTimeout'>> = ({ onTimeout }) => {
    const [hasTimedOut, setHasTimedOut] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setHasTimedOut(true), TIMEOUT_MS);
        return () => clearTimeout(timer);
    }, []);

    return (
        <>
            <LottieView
                source={require('../assets/animations/car-loading.json')}
                autoPlay
                loop
                style={styles.animation}
            />
            <Text style={styles.text} accessibilityLiveRegion="polite">
                {hasTimedOut ? INFO_MESSAGES.SEARCH_TAKING_LONGER : INFO_MESSAGES.SEARCH_IN_PROGRESS}
            </Text>
            {hasTimedOut && onTimeout && (
                <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={onTimeout}
                    accessibilityLabel={ACCESSIBILITY_LABELS.CANCEL_SEARCH}
                    accessibilityRole="button"
                >
                    <Text style={styles.cancelButtonText}>{ACTION_LABELS.CANCEL}</Text>
                </TouchableOpacity>
            )}
        </>
    );
};

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ visible, onTimeout }) => {
    const [opacity] = useState(() => new Animated.Value(0));

    useEffect(() => {
        Animated.timing(opacity, {
            toValue: visible ? 1 : 0,
            duration: visible ? FADE_IN_MS : FADE_OUT_MS,
            useNativeDriver: true,
        }).start();
    }, [visible, opacity]);

    return (
        <Animated.View
            testID="loading-overlay"
            style={[styles.container, { opacity }]}
            pointerEvents={visible ? 'auto' : 'none'}
            accessibilityElementsHidden={!visible}
            importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
            accessibilityViewIsModal={visible}
        >
            {visible && <LoadingContent onTimeout={onTimeout} />}
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: COLORS.SURFACE,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: Z_INDEX.OVERLAY,
        elevation: Platform.OS === 'android' ? Z_INDEX.OVERLAY : undefined,
    },
    animation: {
        width: ANIMATION_SIZE,
        height: ANIMATION_SIZE,
    },
    text: {
        marginTop: SPACING.LARGE,
        fontSize: FONT_SIZES.XL,
        color: COLORS.TEXT,
        fontWeight: '600',
    },
    cancelButton: {
        marginTop: SPACING.LARGE,
        paddingVertical: SPACING.MEDIUM,
        paddingHorizontal: SPACING.XL,
        backgroundColor: COLORS.PRIMARY_STRONG,
        borderRadius: BORDER_RADIUS.MEDIUM,
    },
    cancelButtonText: {
        color: COLORS.WHITE,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
});

import React, { useRef, useEffect, useState } from 'react';
import { StyleSheet, View, Text, Dimensions, Platform, Animated, TouchableOpacity } from 'react-native';
import LottieView from 'lottie-react-native';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../constants';

const TIMEOUT_MS = 30000;

interface LoadingOverlayProps {
    visible: boolean;
    onTimeout?: () => void;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ visible, onTimeout }) => {
    const opacity = useRef(new Animated.Value(0)).current;
    const [hasTimedOut, setHasTimedOut] = useState(false);

    useEffect(() => {
        Animated.timing(opacity, {
            toValue: visible ? 1 : 0,
            duration: visible ? 200 : 150,
            useNativeDriver: true,
        }).start();
    }, [visible, opacity]);

    useEffect(() => {
        if (!visible) {
            setHasTimedOut(false);
            return;
        }

        const timer = setTimeout(() => {
            setHasTimedOut(true);
        }, TIMEOUT_MS);

        return () => clearTimeout(timer);
    }, [visible]);

    return (
        <Animated.View
            style={[styles.container, { opacity }]}
            pointerEvents={visible ? 'auto' : 'none'}
        >
            <LottieView
                source={require('../assets/animations/car-loading.json')}
                autoPlay
                loop
                style={styles.animation}
            />
            <Text style={styles.text}>
                {hasTimedOut ? 'Taking longer than expected...' : 'Sit tight, finding some recs'}
            </Text>
            {hasTimedOut && onTimeout && (
                <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={onTimeout}
                    accessibilityLabel="Cancel search"
                    accessibilityRole="button"
                >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
            )}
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
        zIndex: 9999,
        elevation: Platform.OS === 'android' ? 9999 : undefined,
    },
    animation: {
        width: 200,
        height: 200,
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
        backgroundColor: COLORS.PRIMARY,
        borderRadius: BORDER_RADIUS.MEDIUM,
    },
    cancelButtonText: {
        color: COLORS.SURFACE,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
});

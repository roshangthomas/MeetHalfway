import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import {
    ACCESSIBILITY_HINTS,
    ACTION_LABELS,
    BORDER_RADIUS,
    COLORS,
    INFO_MESSAGES,
    MIN_TOUCH_TARGET,
    SPACING,
    TYPE_SCALE,
} from '../../constants';

/** Shown in place of the route block while the device location is being found. */
export const DetectingLocation = React.memo(function DetectingLocation() {
    return (
        <View style={styles.detecting} accessibilityLiveRegion="polite">
            <ActivityIndicator size="small" color={COLORS.PRIMARY_TEXT} />
            <Text style={styles.detectingText}>{INFO_MESSAGES.DETECTING_LOCATION}</Text>
        </View>
    );
});

interface LocationUnavailableProps {
    message: string | null;
    onRetry: () => void;
    onEnterManually: () => void;
}

/** Location detection failed: say why and offer to retry or type an address. */
export const LocationUnavailable = React.memo(function LocationUnavailable({
    message,
    onRetry,
    onEnterManually,
}: LocationUnavailableProps) {
    return (
        <View style={styles.unavailable}>
            {message ? (
                <Text style={styles.error} accessibilityRole="alert">
                    {message}
                </Text>
            ) : null}
            <Pressable
                style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed]}
                onPress={onRetry}
                accessibilityRole="button"
                accessibilityLabel={ACTION_LABELS.TRY_AGAIN}
                accessibilityHint={ACCESSIBILITY_HINTS.RETRY_LOCATION}
            >
                <Text style={[styles.buttonText, styles.primaryText]}>{ACTION_LABELS.TRY_AGAIN}</Text>
            </Pressable>
            <Pressable
                style={({ pressed }) => [styles.button, styles.secondary, pressed && styles.pressed]}
                onPress={onEnterManually}
                accessibilityRole="button"
                accessibilityLabel={ACTION_LABELS.ENTER_LOCATION_MANUALLY}
                accessibilityHint={ACCESSIBILITY_HINTS.ENTER_LOCATION_MANUALLY}
            >
                <Text style={[styles.buttonText, styles.secondaryText]}>{ACTION_LABELS.ENTER_LOCATION_MANUALLY}</Text>
            </Pressable>
        </View>
    );
});

const styles = StyleSheet.create({
    detecting: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.SMALL,
        minHeight: MIN_TOUCH_TARGET,
        paddingHorizontal: SPACING.MEDIUM,
        backgroundColor: COLORS.BACKGROUND,
        borderRadius: BORDER_RADIUS.XL,
    },
    detectingText: {
        fontSize: TYPE_SCALE.SECONDARY,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
    },
    unavailable: {
        gap: SPACING.SMALL + SPACING.XS,
    },
    error: {
        fontSize: TYPE_SCALE.SECONDARY,
        color: COLORS.ERROR,
        textAlign: 'center',
    },
    button: {
        minHeight: MIN_TOUCH_TARGET + SPACING.XS,
        borderRadius: BORDER_RADIUS.XL,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: SPACING.MEDIUM,
    },
    primary: {
        backgroundColor: COLORS.PRIMARY_STRONG,
    },
    secondary: {
        borderWidth: 1,
        borderColor: COLORS.PRIMARY_TEXT,
    },
    pressed: {
        opacity: 0.8,
    },
    buttonText: {
        fontSize: TYPE_SCALE.NAME,
        fontWeight: '600',
    },
    primaryText: {
        color: COLORS.WHITE,
    },
    secondaryText: {
        color: COLORS.PRIMARY_TEXT,
    },
});

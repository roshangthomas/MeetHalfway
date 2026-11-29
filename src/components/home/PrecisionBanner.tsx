import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BORDER_RADIUS, COLORS, ERROR_MESSAGES, HOME_COPY, MIN_TOUCH_TARGET, SPACING, TYPE_SCALE } from '../../constants';

const ICON_SIZE = 18;
const CHEVRON_SIZE = 16;

interface PrecisionBannerProps {
    onPress: () => void;
}

/** Android "approximate location" warning; tapping it asks for precise location. */
export const PrecisionBanner = React.memo(function PrecisionBanner({ onPress }: PrecisionBannerProps) {
    return (
        <Pressable
            style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={ERROR_MESSAGES.LOCATION_PRECISION_LIMITED}
            accessibilityHint={HOME_COPY.PRECISION_HINT}
        >
            <Ionicons name="warning-outline" size={ICON_SIZE} color={COLORS.WARNING_BANNER_TEXT} />
            <Text style={styles.text}>{ERROR_MESSAGES.LOCATION_PRECISION_LIMITED}</Text>
            <Ionicons name="chevron-forward" size={CHEVRON_SIZE} color={COLORS.WARNING_BANNER_TEXT} />
        </Pressable>
    );
});

const styles = StyleSheet.create({
    banner: {
        minHeight: MIN_TOUCH_TARGET,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.SMALL,
        paddingVertical: SPACING.SMALL,
        paddingHorizontal: SPACING.MEDIUM - SPACING.XS,
        backgroundColor: COLORS.WARNING_BANNER_BG,
        borderWidth: 1,
        borderColor: COLORS.WARNING_BANNER_BORDER,
        borderRadius: BORDER_RADIUS.MEDIUM,
    },
    pressed: {
        opacity: 0.8,
    },
    text: {
        flex: 1,
        fontSize: TYPE_SCALE.META,
        color: COLORS.WARNING_BANNER_TEXT,
    },
});

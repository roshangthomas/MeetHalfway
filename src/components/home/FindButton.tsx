import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BORDER_RADIUS, COLORS, HOME_COPY, SPACING, TYPE_SCALE } from '../../constants';

const BUTTON_HEIGHT = 56;
const ARROW_SIZE = 18;
const DISABLED_OPACITY = 0.7;

interface FindButtonProps {
    isDisabled: boolean;
    onPress: () => void;
}

/** Primary "Find the middle →" button; disabled until every person has an address. */
export const FindButton = React.memo(function FindButton({ isDisabled, onPress }: FindButtonProps) {
    const accessibilityState = useMemo(() => ({ disabled: isDisabled }), [isDisabled]);

    return (
        <Pressable
            style={({ pressed }) => [styles.button, isDisabled && styles.disabled, pressed && !isDisabled && styles.pressed]}
            onPress={onPress}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityLabel={HOME_COPY.FIND}
            accessibilityHint={HOME_COPY.FIND_HINT}
            accessibilityState={accessibilityState}
        >
            <Text style={styles.text}>{HOME_COPY.FIND}</Text>
            <Ionicons name="arrow-forward" size={ARROW_SIZE} color={COLORS.WHITE} />
        </Pressable>
    );
});

const styles = StyleSheet.create({
    button: {
        height: BUTTON_HEIGHT,
        borderRadius: BORDER_RADIUS.XL,
        backgroundColor: COLORS.PRIMARY_STRONG,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: SPACING.SMALL,
    },
    disabled: {
        opacity: DISABLED_OPACITY,
    },
    pressed: {
        opacity: 0.85,
    },
    text: {
        fontSize: TYPE_SCALE.BUTTON,
        fontWeight: '700',
        color: COLORS.WHITE,
    },
});

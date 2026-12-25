import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { BORDER_RADIUS, COLORS, MIN_TOUCH_TARGET, RESULTS_COPY, SPACING, TYPE_SCALE } from '../../constants';
import { useScreenReaderAnnouncement } from '../../hooks/useScreenReaderAnnouncement';

interface ShowMoreFooterProps {
    isLoading: boolean;
    errorMessage: string | null;
    onPress: () => void;
}

/** Below the results list: measures and adds the next few places. */
export const ShowMoreFooter = React.memo(function ShowMoreFooter({ isLoading, errorMessage, onPress }: ShowMoreFooterProps) {
    const buttonState = useMemo(() => ({ disabled: isLoading, busy: isLoading }), [isLoading]);
    const label = isLoading ? RESULTS_COPY.LOADING_MORE : RESULTS_COPY.SHOW_MORE;
    useScreenReaderAnnouncement(errorMessage);

    return (
        <View style={styles.container}>
            {errorMessage !== null && (
                <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
                    {errorMessage}
                </Text>
            )}
            <Pressable
                style={({ pressed }) => [styles.button, pressed && styles.pressed]}
                onPress={onPress}
                disabled={isLoading}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityHint={RESULTS_COPY.SHOW_MORE_HINT}
                accessibilityState={buttonState}
            >
                {isLoading && <ActivityIndicator size="small" color={COLORS.PRIMARY_TEXT} />}
                <Text style={styles.label}>{label}</Text>
            </Pressable>
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: SPACING.LARGE,
        paddingVertical: SPACING.MEDIUM,
        gap: SPACING.SMALL,
    },
    error: {
        fontSize: TYPE_SCALE.META,
        color: COLORS.ERROR,
        textAlign: 'center',
    },
    button: {
        minHeight: MIN_TOUCH_TARGET,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: SPACING.SMALL,
        borderWidth: 1,
        borderColor: COLORS.PRIMARY_TEXT,
        borderRadius: BORDER_RADIUS.LARGE,
    },
    pressed: {
        opacity: 0.7,
    },
    label: {
        fontSize: TYPE_SCALE.BODY,
        fontWeight: '600',
        color: COLORS.PRIMARY_TEXT,
    },
});

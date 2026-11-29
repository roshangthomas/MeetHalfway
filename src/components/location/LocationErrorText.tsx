import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { COLORS, FONT_SIZES, SPACING } from '../../constants';
import { useScreenReaderAnnouncement } from '../../hooks/useScreenReaderAnnouncement';

interface LocationErrorTextProps {
    /** User-facing message; nothing is rendered when null. */
    message: string | null;
}

/** A location screen's error, read out when it appears (live region on Android, announcement on iOS). */
export const LocationErrorText = React.memo<LocationErrorTextProps>(({ message }) => {
    useScreenReaderAnnouncement(message);
    if (!message) {
        return null;
    }
    return (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {message}
        </Text>
    );
});

LocationErrorText.displayName = 'LocationErrorText';

const styles = StyleSheet.create({
    error: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.ERROR,
        textAlign: 'center',
        marginVertical: SPACING.MEDIUM,
    },
});

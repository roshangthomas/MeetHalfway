import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { BORDER_RADIUS, COLORS, FAIRNESS_LABELS, FONT_SIZES, SPACING } from '../constants';
import { FairnessLevel } from '../types';
import { getFairnessLevel } from '../utils/fairness';

type KnownFairnessLevel = Exclude<FairnessLevel, 'unknown'>;

const BADGE_COLORS: Record<KnownFairnessLevel, string> = {
    'very-fair': COLORS.SUCCESS,
    fair: COLORS.WARNING,
    uneven: COLORS.ERROR,
};

interface FairnessBadgeProps {
    /** Minutes between the longest and shortest trip; null when any trip is unknown. */
    maxTimeDifference: number | null | undefined;
    style?: StyleProp<ViewStyle>;
}

/** Shows how evenly the trip is split. Renders nothing when travel data is incomplete. */
export const FairnessBadge = React.memo<FairnessBadgeProps>(({ maxTimeDifference, style }) => {
    const level = getFairnessLevel({ maxTimeDifference });
    if (level === 'unknown') {
        return null;
    }

    const label = FAIRNESS_LABELS[level];
    return (
        <View
            style={[styles.badge, { backgroundColor: BADGE_COLORS[level] }, style]}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`Fairness: ${label}`}
        >
            <Text style={styles.text}>{label}</Text>
        </View>
    );
});

FairnessBadge.displayName = 'FairnessBadge';

const styles = StyleSheet.create({
    badge: {
        paddingHorizontal: SPACING.MEDIUM,
        paddingVertical: SPACING.XS,
        borderRadius: BORDER_RADIUS.XL,
    },
    text: {
        color: COLORS.SURFACE,
        fontSize: FONT_SIZES.SMALL,
        fontWeight: '600',
    },
});

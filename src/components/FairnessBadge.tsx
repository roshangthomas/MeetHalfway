import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ACCESSIBILITY_LABELS, BORDER_RADIUS, COLORS, FAIRNESS_LABELS, FONT_SIZES, SPACING } from '../constants';
import { FairnessLevel } from '../types';
import { getFairnessLevel } from '../utils/fairness';

type KnownFairnessLevel = Exclude<FairnessLevel, 'unknown'>;

/** Fills behind the white label, each at least 4.5:1 (SUCCESS and WARNING themselves are not). */
const BADGE_COLORS: Record<KnownFairnessLevel, string> = {
    'very-fair': COLORS.SUCCESS_TEXT,
    fair: COLORS.WARNING_TEXT,
    uneven: COLORS.ERROR,
};

interface FairnessBadgeProps {
    /** Minutes between the longest and shortest trip; null when any trip is unknown. */
    maxTimeDifference: number | null;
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
            accessibilityLabel={ACCESSIBILITY_LABELS.fairness(label)}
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
        color: COLORS.WHITE,
        fontSize: FONT_SIZES.SMALL,
        fontWeight: '600',
    },
});

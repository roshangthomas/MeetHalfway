import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { ACCESSIBILITY_LABELS, COLORS, SPACING } from '../constants';

const DEFAULT_SIZE = 14;

interface RatingDisplayProps {
    rating?: number;
    totalRatings?: number;
    /** Star and rating font size; the review count is one point smaller. */
    size?: number;
    showCount?: boolean;
}

/** Star, rating and review count, read by screen readers as one phrase. */
export const RatingDisplay = React.memo<RatingDisplayProps>(({
    rating,
    totalRatings,
    size = DEFAULT_SIZE,
    showCount = true,
}) => {
    if (!rating) {
        return null;
    }

    const ratingText = rating.toFixed(1);
    const reviewCount = showCount && totalRatings !== undefined && totalRatings > 0 ? totalRatings : null;

    return (
        <View
            style={styles.ratingContainer}
            accessible
            accessibilityRole="text"
            accessibilityLabel={ACCESSIBILITY_LABELS.rating(ratingText, reviewCount)}
        >
            <FontAwesome name="star" size={size} color={COLORS.TEXT} />
            <Text style={[styles.ratingNumber, { fontSize: size }]}>{ratingText}</Text>
            {reviewCount !== null && (
                <Text style={[styles.ratingCount, { fontSize: size - 1 }]}>({reviewCount})</Text>
            )}
        </View>
    );
});

RatingDisplay.displayName = 'RatingDisplay';

const styles = StyleSheet.create({
    ratingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.XS,
    },
    ratingNumber: {
        fontWeight: '600',
        color: COLORS.TEXT,
    },
    // Passes AA on both SURFACE and BACKGROUND, wherever the rating is shown.
    ratingCount: {
        color: COLORS.TEXT_SECONDARY_ON_TINT,
    },
});

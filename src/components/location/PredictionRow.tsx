import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ADDRESS_SEARCH_COPY, COLORS, SPACING, TYPE_SCALE } from '../../constants';
import type { PlacePrediction } from '../../types/api';
import { formatDistance } from '../../utils';

const ICON_BUBBLE_SIZE = 32;
const ICON_SIZE = 18;
const ROW_MIN_HEIGHT = 60;
const ROW_PADDING_VERTICAL = 10;
const TEXT_GAP = 2;

interface PredictionRowProps {
    prediction: PlacePrediction;
    onSelect: (prediction: PlacePrediction) => void;
    /** Hairline under the row; off for the last row. */
    hasDivider: boolean;
}

/** One address suggestion: pin, place name, the area it is in, and how far away it is. */
export const PredictionRow = React.memo(function PredictionRow({ prediction, onSelect, hasDivider }: PredictionRowProps) {
    const { mainText, secondaryText, distanceMeters } = prediction;
    const distance = distanceMeters === null ? null : formatDistance(distanceMeters);
    const handlePress = useCallback(() => onSelect(prediction), [onSelect, prediction]);

    return (
        <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            onPress={handlePress}
            accessibilityRole="button"
            accessibilityLabel={ADDRESS_SEARCH_COPY.suggestionLabel([mainText, secondaryText, distance?.spoken ?? null])}
            accessibilityHint={ADDRESS_SEARCH_COPY.SELECT_HINT}
        >
            <View style={styles.iconBubble}>
                <Ionicons name="location-outline" size={ICON_SIZE} color={COLORS.PRIMARY_TEXT} />
            </View>
            <View style={[styles.content, hasDivider && styles.divider]}>
                <View style={styles.text}>
                    <Text style={styles.mainText} numberOfLines={1}>
                        {mainText}
                    </Text>
                    {secondaryText ? (
                        <Text style={styles.secondaryText} numberOfLines={1}>
                            {secondaryText}
                        </Text>
                    ) : null}
                </View>
                {distance ? <Text style={styles.distance}>{distance.text}</Text> : null}
            </View>
        </Pressable>
    );
});

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.MEDIUM - SPACING.XS,
        paddingLeft: SPACING.XS,
    },
    pressed: {
        backgroundColor: COLORS.BACKGROUND,
    },
    iconBubble: {
        width: ICON_BUBBLE_SIZE,
        height: ICON_BUBBLE_SIZE,
        borderRadius: ICON_BUBBLE_SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.PRIMARY_LIGHT,
    },
    content: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.SMALL,
        minHeight: ROW_MIN_HEIGHT,
        paddingVertical: ROW_PADDING_VERTICAL,
        paddingRight: SPACING.XS,
    },
    divider: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: COLORS.GRAY_LIGHT,
    },
    text: {
        flex: 1,
        gap: TEXT_GAP,
    },
    mainText: {
        fontSize: TYPE_SCALE.BODY,
        fontWeight: '600',
        color: COLORS.TEXT,
    },
    // The tint-safe grey: a pressed row turns BACKGROUND.
    secondaryText: {
        fontSize: TYPE_SCALE.META,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
    },
    distance: {
        fontSize: TYPE_SCALE.META,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
    },
});

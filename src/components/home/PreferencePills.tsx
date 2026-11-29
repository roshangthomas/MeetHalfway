import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, HOME_COPY, MIN_TOUCH_TARGET, SPACING, TRAVEL_MODE_CONFIG, TYPE_SCALE } from '../../constants';
import type { PlaceCategory, TravelMode } from '../../types';
import { categoriesLabel } from '../../utils/searchCopy';

const PILL_ICON_SIZE = 18;
const CHEVRON_SIZE = 16;
const PILL_PADDING = 14;

interface PillProps {
    icon: React.ComponentProps<typeof Ionicons>['name'];
    label: string;
    accessibilityLabel: string;
    accessibilityHint: string;
    onPress: () => void;
}

const Pill = ({ icon, label, accessibilityLabel, accessibilityHint, onPress }: PillProps) => (
    <Pressable
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
    >
        <Ionicons name={icon} size={PILL_ICON_SIZE} color={COLORS.TEXT} />
        <Text style={styles.label} numberOfLines={1}>
            {label}
        </Text>
        <Ionicons name="chevron-down" size={CHEVRON_SIZE} color={COLORS.TEXT_SECONDARY} />
    </Pressable>
);

interface PreferencePillsProps {
    travelMode: TravelMode;
    categories: readonly PlaceCategory[];
    onOpenTravelMode: () => void;
    onOpenCategories: () => void;
}

/** "Drive ⌄" and "Restaurants, Bars ⌄": each opens its picker sheet. */
export const PreferencePills = React.memo(function PreferencePills({
    travelMode,
    categories,
    onOpenTravelMode,
    onOpenCategories,
}: PreferencePillsProps) {
    const mode = TRAVEL_MODE_CONFIG[travelMode];
    const placesLabel = categoriesLabel(categories);

    return (
        <View style={styles.row}>
            <Pill
                icon={mode.icon}
                label={mode.label}
                accessibilityLabel={HOME_COPY.travelModeLabel(mode.label)}
                accessibilityHint={HOME_COPY.TRAVEL_MODE_HINT}
                onPress={onOpenTravelMode}
            />
            <Pill
                icon="restaurant-outline"
                label={placesLabel}
                accessibilityLabel={HOME_COPY.categoriesLabel(placesLabel)}
                accessibilityHint={HOME_COPY.CATEGORIES_HINT}
                onPress={onOpenCategories}
            />
        </View>
    );
});

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: SPACING.SMALL,
    },
    pill: {
        height: MIN_TOUCH_TARGET,
        maxWidth: '100%',
        borderRadius: MIN_TOUCH_TARGET / 2,
        borderWidth: 1,
        borderColor: COLORS.GRAY_LIGHT,
        paddingHorizontal: PILL_PADDING,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.SMALL,
        backgroundColor: COLORS.SURFACE,
    },
    pressed: {
        opacity: 0.7,
    },
    label: {
        flexShrink: 1,
        fontSize: TYPE_SCALE.BODY,
        fontWeight: '500',
        color: COLORS.TEXT,
    },
});

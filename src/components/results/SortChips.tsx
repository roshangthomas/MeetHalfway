import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MIN_TOUCH_TARGET, RESULTS_COPY, SPACING, TYPE_SCALE } from '../../constants';
import type { SortOption } from '../../types';
import { filtersChipLabel } from '../../utils/resultsView';

/** Sort chips in display order. */
export const RESULTS_SORT_OPTIONS = [
    { value: 'recommended', label: RESULTS_COPY.SORT_BEST_MATCH },
    { value: 'travelTimeDiff', label: RESULTS_COPY.SORT_FAIREST },
    { value: 'rating', label: RESULTS_COPY.SORT_TOP_RATED },
] as const satisfies readonly { value: SortOption; label: string }[];

const CHIP_HEIGHT = 34;
const CHIP_PADDING = 14;
const FILTERS_CHIP_PADDING = 12;
const FILTERS_ICON_SIZE = 16;
/** Grows the 34pt chips to a 44pt touch target without changing their look. */
const CHIP_HIT_SLOP = { top: (MIN_TOUCH_TARGET - CHIP_HEIGHT) / 2, bottom: (MIN_TOUCH_TARGET - CHIP_HEIGHT) / 2 };

interface SortChipProps {
    value: SortOption;
    label: string;
    isSelected: boolean;
    onPress: (value: SortOption) => void;
}

const SortChip = React.memo(function SortChip({ value, label, isSelected, onPress }: SortChipProps) {
    const handlePress = useCallback(() => onPress(value), [onPress, value]);
    const accessibilityState = useMemo(() => ({ selected: isSelected }), [isSelected]);

    return (
        <Pressable
            style={[styles.chip, isSelected && styles.chipActive]}
            onPress={handlePress}
            hitSlop={CHIP_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={accessibilityState}
        >
            <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>{label}</Text>
        </Pressable>
    );
});

interface SortChipsProps {
    sortOption: SortOption;
    onSortChange: (option: SortOption) => void;
    /** Filters currently narrowing the list; the Filters chip shows the count. */
    activeFilterCount: number;
    onOpenFilters: () => void;
}

/** Horizontally scrolling sort chips (single choice) followed by the Filters chip. */
export const SortChips = React.memo(function SortChips({
    sortOption,
    onSortChange,
    activeFilterCount,
    onOpenFilters,
}: SortChipsProps) {
    const hasActiveFilters = activeFilterCount > 0;
    const filtersLabel = filtersChipLabel(activeFilterCount);

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}
            keyboardShouldPersistTaps="handled"
        >
            {RESULTS_SORT_OPTIONS.map((option) => (
                <SortChip
                    key={option.value}
                    value={option.value}
                    label={option.label}
                    isSelected={option.value === sortOption}
                    onPress={onSortChange}
                />
            ))}
            <Pressable
                style={[styles.chip, styles.filtersChip, hasActiveFilters && styles.chipActive]}
                onPress={onOpenFilters}
                hitSlop={CHIP_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={filtersLabel}
                accessibilityHint={RESULTS_COPY.FILTERS_HINT}
            >
                <Ionicons
                    name="options-outline"
                    size={FILTERS_ICON_SIZE}
                    color={hasActiveFilters ? COLORS.WHITE : COLORS.TEXT}
                />
                <Text style={[styles.chipText, hasActiveFilters && styles.chipTextActive]}>{filtersLabel}</Text>
            </Pressable>
        </ScrollView>
    );
});

const styles = StyleSheet.create({
    row: {
        gap: SPACING.SMALL,
        paddingHorizontal: SPACING.LARGE,
        paddingBottom: SPACING.MEDIUM - SPACING.XS,
    },
    chip: {
        height: CHIP_HEIGHT,
        borderRadius: CHIP_HEIGHT / 2,
        paddingHorizontal: CHIP_PADDING,
        borderWidth: 1,
        borderColor: COLORS.GRAY_LIGHT,
        backgroundColor: COLORS.SURFACE,
        flexDirection: 'row',
        alignItems: 'center',
    },
    chipActive: {
        backgroundColor: COLORS.TEXT,
        borderColor: COLORS.TEXT,
    },
    filtersChip: {
        paddingHorizontal: FILTERS_CHIP_PADDING,
        gap: SPACING.XS + SPACING.XS / 2,
    },
    chipText: {
        fontSize: TYPE_SCALE.SECONDARY,
        fontWeight: '500',
        color: COLORS.TEXT,
    },
    chipTextActive: {
        color: COLORS.WHITE,
    },
});

import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MIN_TOUCH_TARGET, RESULTS_COPY, SEARCH_COPY, SHADOWS, SPACING, TYPE_SCALE } from '../../constants';
import type { PlaceCategory, TravelMode } from '../../types';
import { modeAndCategoriesLine, participantsSummary } from '../../utils/searchCopy';
import { participantColor } from '../map';

const BAR_RADIUS = 18;
const BACK_ICON_SIZE = 22;
const DOT_SIZE = 8;
const LINE_ONE_HEIGHT = 20;

interface ResultsSummaryBarProps {
    /** Everyone in the search, including the user. */
    participantCount: number;
    travelMode: TravelMode;
    categories: readonly PlaceCategory[];
    onBack: () => void;
    onEdit: () => void;
}

const Dot = ({ index }: { index: number }) => {
    const colorStyle = useMemo(() => ({ backgroundColor: participantColor(index) }), [index]);
    return <View style={[styles.dot, colorStyle]} />;
};

/** Floating bar over the Results map: back, who and how ("You and Them", "Drive · Bars"), Edit. */
export const ResultsSummaryBar = React.memo(function ResultsSummaryBar({
    participantCount,
    travelMode,
    categories,
    onBack,
    onEdit,
}: ResultsSummaryBarProps) {
    const othersCount = Math.max(participantCount - 1, 1);
    const otherIndexes = useMemo(() => Array.from({ length: othersCount }, (_, index) => index + 1), [othersCount]);
    const detailLine = modeAndCategoriesLine(travelMode, categories);
    const summaryLabel = `${participantsSummary(othersCount)}. ${detailLine}`;

    return (
        <View style={styles.bar}>
            <Pressable
                style={styles.back}
                onPress={onBack}
                accessibilityRole="button"
                accessibilityLabel={RESULTS_COPY.BACK}
            >
                <Ionicons name="chevron-back" size={BACK_ICON_SIZE} color={COLORS.TEXT} />
            </Pressable>
            <View style={styles.summary} accessible accessibilityLabel={summaryLabel}>
                <View style={styles.lineOne}>
                    <Dot index={0} />
                    <Text style={styles.name}>{SEARCH_COPY.YOU}</Text>
                    <Text style={styles.and}>{SEARCH_COPY.AND}</Text>
                    <View style={styles.dots}>
                        {otherIndexes.map((index) => (
                            <Dot key={index} index={index} />
                        ))}
                    </View>
                    <Text style={styles.name} numberOfLines={1}>
                        {othersCount === 1 ? SEARCH_COPY.THEM : SEARCH_COPY.othersCount(othersCount)}
                    </Text>
                </View>
                <Text style={styles.detail} numberOfLines={1}>
                    {detailLine}
                </Text>
            </View>
            <Pressable
                style={styles.edit}
                onPress={onEdit}
                accessibilityRole="button"
                accessibilityLabel={RESULTS_COPY.EDIT}
                accessibilityHint={RESULTS_COPY.EDIT_HINT}
            >
                <Text style={styles.editText}>{RESULTS_COPY.EDIT}</Text>
            </Pressable>
        </View>
    );
});

const styles = StyleSheet.create({
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.SURFACE,
        borderRadius: BAR_RADIUS,
        paddingVertical: SPACING.XS,
        paddingLeft: SPACING.XS,
        paddingRight: SPACING.XS,
        ...SHADOWS.FLOATING,
    },
    back: {
        width: MIN_TOUCH_TARGET,
        height: MIN_TOUCH_TARGET,
        alignItems: 'center',
        justifyContent: 'center',
    },
    summary: {
        flex: 1,
        marginLeft: SPACING.XS,
    },
    lineOne: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.XS + SPACING.XS / 2,
        minHeight: LINE_ONE_HEIGHT,
    },
    dots: {
        flexDirection: 'row',
        gap: SPACING.XS / 2,
    },
    dot: {
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: DOT_SIZE / 2,
    },
    name: {
        flexShrink: 1,
        fontSize: TYPE_SCALE.BODY,
        fontWeight: '600',
        color: COLORS.TEXT,
    },
    and: {
        fontSize: TYPE_SCALE.BODY,
        color: COLORS.TEXT_SECONDARY,
    },
    detail: {
        fontSize: TYPE_SCALE.META,
        color: COLORS.TEXT_SECONDARY,
    },
    edit: {
        minWidth: MIN_TOUCH_TARGET,
        height: MIN_TOUCH_TARGET,
        paddingHorizontal: SPACING.SMALL + SPACING.XS / 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    editText: {
        fontSize: TYPE_SCALE.SECONDARY,
        fontWeight: '600',
        color: COLORS.PRIMARY_TEXT,
    },
});

import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, PARTICIPANT_TEXT_COLORS, SPACING, TYPE_SCALE } from '../../constants';
import { computeSplit, splitAccessibilityLabel, splitMinuteLabels } from '../../utils/split';
import { participantColor } from '../map';

const BAR_HEIGHT = 6;
const SEGMENT_GAP = 2;

interface TravelSplitBarProps {
    /** Per-person travel, in participant order (index 0 = the user). */
    travel: readonly { minutes: number | null }[];
}

const participantTextColor = (index: number): string => PARTICIPANT_TEXT_COLORS[index % PARTICIPANT_TEXT_COLORS.length];

/**
 * Bar with one segment per person (width ∝ minutes, grey when unknown), their
 * minutes underneath and the gap label. A pair shares one line ("You 14 min ·
 * 2 min apart · Them 16 min"); a group gets the minutes row with the gap below.
 */
export const TravelSplitBar = React.memo(function TravelSplitBar({ travel }: TravelSplitBarProps) {
    const split = useMemo(() => computeSplit(travel), [travel]);
    const labels = useMemo(() => splitMinuteLabels(travel), [travel]);
    const accessibilityLabel = useMemo(() => splitAccessibilityLabel(travel), [travel]);
    const segmentStyles = useMemo(
        () =>
            split.segments.map((segment) => ({
                flex: segment.flex,
                backgroundColor: segment.known ? participantColor(segment.colorIndex) : COLORS.GRAY_LIGHT,
            })),
        [split],
    );
    const labelColorStyles = useMemo(() => labels.map((_, index) => ({ color: participantTextColor(index) })), [labels]);

    const isPair = travel.length <= 2;
    const gapLabel = split.gapLabel ? (
        <Text style={[styles.label, styles.gapLabel, split.isFair && styles.gapLabelFair]}>{split.gapLabel}</Text>
    ) : null;
    const personLabel = (index: number) => (
        <Text key={index} style={[styles.label, styles.personLabel, labelColorStyles[index]]}>
            {labels[index]}
        </Text>
    );

    return (
        <View style={styles.container} accessible accessibilityLabel={accessibilityLabel}>
            <View style={styles.bar}>
                {segmentStyles.map((segmentStyle, index) => (
                    <View key={index} testID={`split-segment-${index}`} style={[styles.segment, segmentStyle]} />
                ))}
            </View>
            {isPair ? (
                <View testID="split-labels" style={styles.labelsRow}>
                    {labels.length > 0 && personLabel(0)}
                    {gapLabel}
                    {labels.length > 1 && personLabel(1)}
                </View>
            ) : (
                <>
                    <View testID="split-labels" style={styles.labelsRow}>
                        {labels.map((_, index) => personLabel(index))}
                    </View>
                    {gapLabel}
                </>
            )}
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        marginTop: SPACING.XS + SEGMENT_GAP,
        gap: SPACING.XS,
    },
    bar: {
        flexDirection: 'row',
        height: BAR_HEIGHT,
        borderRadius: BAR_HEIGHT / 2,
        overflow: 'hidden',
        gap: SEGMENT_GAP,
    },
    segment: {
        height: BAR_HEIGHT,
    },
    labelsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    label: {
        fontSize: TYPE_SCALE.LABEL,
        fontVariant: ['tabular-nums'],
    },
    personLabel: {
        fontWeight: '600',
    },
    gapLabel: {
        fontWeight: '500',
        color: COLORS.TEXT_SECONDARY_ON_TINT,
    },
    gapLabelFair: {
        color: COLORS.SUCCESS_TEXT,
    },
});

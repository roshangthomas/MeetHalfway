import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    ACCESSIBILITY_LABELS,
    COLORS,
    INFO_MESSAGES,
    MIN_TOUCH_TARGET,
    SEARCH_PROGRESS_COPY,
    SHADOWS,
    SHEET_RADIUS,
    SPACING,
    TYPE_SCALE,
} from '../../constants';
import type { SearchProgressState, SearchStepRow, SearchStepStatus } from '../../utils/searchProgress';
import { StepStatusIcon } from './StepStatusIcon';

/** After this long the card says the search is taking longer; Cancel stays available. */
export const SEARCH_TAKING_LONGER_MS = 30000;

const CARD_SIDE = 12;
const CARD_BOTTOM = 28;
const BAR_HEIGHT = 4;
const BAR_FILL_MS = 180;
const BAR_EASING = Easing.out(Easing.ease);

const STATUS_WORDS: Record<SearchStepStatus, string> = {
    done: SEARCH_PROGRESS_COPY.STATUS_DONE,
    active: SEARCH_PROGRESS_COPY.STATUS_ACTIVE,
    pending: SEARCH_PROGRESS_COPY.STATUS_PENDING,
};

const StepRow = React.memo(function StepRow({ step }: { step: SearchStepRow }) {
    return (
        <View
            style={styles.step}
            accessible
            accessibilityLabel={SEARCH_PROGRESS_COPY.a11yStep(step.label, STATUS_WORDS[step.status], step.value)}
        >
            <StepStatusIcon status={step.status} />
            <Text style={[styles.stepLabel, step.status === 'active' && styles.stepLabelActive]} numberOfLines={1}>
                {step.label}
            </Text>
            {step.value ? (
                <Text style={styles.stepValue} numberOfLines={1}>
                    {step.value}
                </Text>
            ) : null}
        </View>
    );
});

const ProgressBar = ({ progress }: { progress: number }) => {
    const fill = useSharedValue(progress);
    useEffect(() => {
        fill.set(withTiming(progress, { duration: BAR_FILL_MS, easing: BAR_EASING }));
    }, [progress, fill]);
    const fillStyle = useAnimatedStyle(() => ({ width: `${Math.round(fill.get() * 100)}%` }));
    const accessibilityValue = useMemo(() => ({ min: 0, max: 100, now: Math.round(progress * 100) }), [progress]);

    return (
        <View
            style={styles.track}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={SEARCH_PROGRESS_COPY.PROGRESS}
            accessibilityValue={accessibilityValue}
        >
            <Animated.View style={[styles.fill, fillStyle]} />
        </View>
    );
};

interface SearchProgressOverlayProps {
    progress: SearchProgressState;
    /** "2145 Mission St and Lake Merritt, by car". */
    subtitle: string;
    onCancel: () => void;
    onLayout?: (event: LayoutChangeEvent) => void;
}

/** Progress card over Home's map while a search runs (2b). Mount it only while searching. */
export const SearchProgressOverlay = React.memo(function SearchProgressOverlay({
    progress,
    subtitle,
    onCancel,
    onLayout,
}: SearchProgressOverlayProps) {
    const insets = useSafeAreaInsets();
    const [isTakingLonger, setIsTakingLonger] = useState(false);
    const cardPosition = useMemo(() => ({ bottom: insets.bottom + CARD_BOTTOM }), [insets.bottom]);

    useEffect(() => {
        const timer = setTimeout(() => setIsTakingLonger(true), SEARCH_TAKING_LONGER_MS);
        return () => clearTimeout(timer);
    }, []);

    return (
        <View style={[styles.card, cardPosition]} onLayout={onLayout} accessibilityViewIsModal>
            <View style={styles.heading}>
                <Text style={styles.title} accessibilityRole="header">
                    {SEARCH_PROGRESS_COPY.TITLE}
                </Text>
                <Text style={styles.subtitle}>{subtitle}</Text>
                {isTakingLonger && (
                    <Text style={styles.subtitle} accessibilityLiveRegion="polite" accessibilityRole="alert">
                        {INFO_MESSAGES.SEARCH_TAKING_LONGER}
                    </Text>
                )}
            </View>
            <View style={styles.steps} accessibilityLiveRegion="polite">
                {progress.steps.map((step) => (
                    <StepRow key={step.key} step={step} />
                ))}
            </View>
            <ProgressBar progress={progress.progress} />
            <Pressable
                style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
                onPress={onCancel}
                accessibilityRole="button"
                accessibilityLabel={ACCESSIBILITY_LABELS.CANCEL_SEARCH}
            >
                <Text style={styles.cancelText}>{SEARCH_PROGRESS_COPY.CANCEL}</Text>
            </Pressable>
        </View>
    );
});

const styles = StyleSheet.create({
    card: {
        position: 'absolute',
        left: CARD_SIDE,
        right: CARD_SIDE,
        backgroundColor: COLORS.SURFACE,
        borderRadius: SHEET_RADIUS,
        paddingTop: SPACING.XL,
        paddingHorizontal: SPACING.LARGE + SPACING.XS / 2,
        paddingBottom: SPACING.LARGE,
        gap: SPACING.MEDIUM + SPACING.XS / 2,
        ...SHADOWS.FLOATING,
    },
    heading: {
        gap: SPACING.XS,
    },
    title: {
        fontSize: TYPE_SCALE.TITLE,
        fontWeight: '700',
        color: COLORS.TEXT,
    },
    subtitle: {
        fontSize: TYPE_SCALE.SECONDARY,
        color: COLORS.TEXT_SECONDARY,
    },
    steps: {
        gap: SPACING.MEDIUM - SPACING.XS / 2,
    },
    step: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.MEDIUM - SPACING.XS,
    },
    stepLabel: {
        flex: 1,
        fontSize: TYPE_SCALE.BODY,
        color: COLORS.TEXT,
    },
    stepLabelActive: {
        fontWeight: '600',
    },
    stepValue: {
        flexShrink: 1,
        fontSize: TYPE_SCALE.SECONDARY,
        color: COLORS.TEXT_SECONDARY,
        fontVariant: ['tabular-nums'],
    },
    track: {
        height: BAR_HEIGHT,
        borderRadius: BAR_HEIGHT / 2,
        backgroundColor: COLORS.SKELETON,
        overflow: 'hidden',
    },
    fill: {
        height: BAR_HEIGHT,
        borderRadius: BAR_HEIGHT / 2,
        backgroundColor: COLORS.PRIMARY,
    },
    cancel: {
        alignSelf: 'center',
        minHeight: MIN_TOUCH_TARGET,
        minWidth: MIN_TOUCH_TARGET * 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pressed: {
        opacity: 0.7,
    },
    cancelText: {
        fontSize: TYPE_SCALE.BODY,
        fontWeight: '600',
        color: COLORS.TEXT_SECONDARY,
    },
});

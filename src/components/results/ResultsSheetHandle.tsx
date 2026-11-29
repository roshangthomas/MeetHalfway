import React, { useCallback } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { useBottomSheet } from '@gorhom/bottom-sheet';
import { COLORS, RESULTS_COPY, SPACING } from '../../constants';
import { RESULTS_SNAP_POINTS } from './resultsSheet';

const GRABBER_WIDTH = 36;
const GRABBER_HEIGHT = 5;
const GRABBER_RADIUS = 3;
const LAST_SNAP_INDEX = RESULTS_SNAP_POINTS.length - 1;
const ACCESSIBILITY_ACTIONS = [{ name: 'increment' }, { name: 'decrement' }];

/**
 * Grabber for the Results sheet. Dragging is handled by the sheet; screen-reader
 * users swipe up/down on it (adjustable) to move between snap points.
 */
export const ResultsSheetHandle = React.memo(function ResultsSheetHandle() {
    const { snapToIndex, animatedIndex } = useBottomSheet();

    const handleAccessibilityAction = useCallback(
        (event: AccessibilityActionEvent) => {
            const currentIndex = Math.round(animatedIndex.get());
            if (event.nativeEvent.actionName === 'increment') {
                snapToIndex(Math.min(currentIndex + 1, LAST_SNAP_INDEX));
            } else if (event.nativeEvent.actionName === 'decrement') {
                snapToIndex(Math.max(currentIndex - 1, 0));
            }
        },
        [animatedIndex, snapToIndex],
    );

    return (
        <View
            style={styles.handle}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={RESULTS_COPY.SHEET_HANDLE}
            accessibilityHint={RESULTS_COPY.SHEET_HANDLE_HINT}
            accessibilityActions={ACCESSIBILITY_ACTIONS}
            onAccessibilityAction={handleAccessibilityAction}
        >
            <View style={styles.grabber} />
        </View>
    );
});

const styles = StyleSheet.create({
    handle: {
        alignItems: 'center',
        paddingTop: SPACING.SMALL + SPACING.XS / 2,
        paddingBottom: SPACING.XS,
    },
    grabber: {
        width: GRABBER_WIDTH,
        height: GRABBER_HEIGHT,
        borderRadius: GRABBER_RADIUS,
        backgroundColor: COLORS.GRAY_LIGHT,
    },
});

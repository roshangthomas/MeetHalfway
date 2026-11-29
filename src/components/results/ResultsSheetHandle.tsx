import React, { useCallback } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { useBottomSheet } from '@gorhom/bottom-sheet';
import { COLORS, RESULTS_COPY } from '../../constants';
import { RESULTS_SHEET_HANDLE, RESULTS_TOP_SNAP_INDEX } from './resultsSheet';

const LAST_SNAP_INDEX = RESULTS_TOP_SNAP_INDEX;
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
        paddingTop: RESULTS_SHEET_HANDLE.PADDING_TOP,
        paddingBottom: RESULTS_SHEET_HANDLE.PADDING_BOTTOM,
    },
    grabber: {
        width: RESULTS_SHEET_HANDLE.GRABBER_WIDTH,
        height: RESULTS_SHEET_HANDLE.GRABBER_HEIGHT,
        borderRadius: RESULTS_SHEET_HANDLE.GRABBER_RADIUS,
        backgroundColor: COLORS.GRAY_LIGHT,
    },
});

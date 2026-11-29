import { useCallback, useRef, useState, type RefObject } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import type { BottomSheetFlatListMethods } from '@gorhom/bottom-sheet';
import { RESULT_ROW_MIN_HEIGHT } from './ResultRow';
import {
    RESULTS_DEFAULT_SNAP_INDEX,
    RESULTS_SHEET_HANDLE_HEIGHT,
    RESULTS_SNAP_FRACTIONS,
    RESULTS_TOP_SNAP_INDEX,
} from './resultsSheet';
import { isRowFullyVisible, rowTopOffset, visibleListHeight } from './rowVisibility';

interface PinnedResultOptions {
    listRef: RefObject<Pick<BottomSheetFlatListMethods, 'scrollToIndex' | 'scrollToOffset'> | null>;
    /** Row ids in list order. */
    visibleIds: readonly string[];
    selectedId: string | null;
    /** Used until the screen has been laid out. */
    windowHeight: number;
}

export interface PinnedResult {
    /** Place to show in the "selected place" slot above the list, if any. */
    pinnedId: string | null;
    isAtTopSnap: boolean;
    /** A map pin was tapped: scroll to its row at the top snap, else pin it if the row is off screen. */
    showRow: (id: string) => void;
    /** Re-sorted or re-filtered: drop the pin and go back to the first row. */
    showTopOfList: () => void;
    /**
     * The list reported a drag. Only at the top snap does that scroll the list (the user
     * took over: drop the pin, returns true); below it the drag moves the sheet instead.
     */
    takeOverFromDrag: () => boolean;
    onSheetChange: (index: number) => void;
    onScreenLayout: (event: LayoutChangeEvent) => void;
    onHeaderLayout: (event: LayoutChangeEvent) => void;
    onRowHeightChange: (id: string, height: number) => void;
    /** Pass to the list's onScrollEndDrag and onMomentumScrollEnd to track where it rests. */
    onListScrollEnd: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

/**
 * Shows a tapped place without fighting the sheet. Below its top snap point the
 * sheet holds its list still, so instead of scrolling, a place whose row is off
 * screen is shown in a pinned slot above the list until the row would be visible,
 * the selection moves on, the list is re-sorted, or the sheet reaches the top
 * snap (where the list scrolls to the row instead).
 */
export function usePinnedResult({ listRef, visibleIds, selectedId, windowHeight }: PinnedResultOptions): PinnedResult {
    const [sheetIndex, setSheetIndex] = useState(RESULTS_DEFAULT_SNAP_INDEX);
    const [pinnedPlaceId, setPinnedPlaceId] = useState<string | null>(null);
    const screenHeightRef = useRef(0);
    const headerHeightRef = useRef(0);
    const rowHeightsRef = useRef(new Map<string, number>());
    const listOffsetRef = useRef(0);
    const isAtTopSnap = sheetIndex === RESULTS_TOP_SNAP_INDEX;

    const isRowOnScreen = useCallback(
        (index: number, atSnapIndex: number) => {
            const rowHeight = rowHeightsRef.current.get(visibleIds[index]) ?? RESULT_ROW_MIN_HEIGHT;
            return isRowFullyVisible({
                rowTop: rowTopOffset(index, visibleIds, rowHeightsRef.current, RESULT_ROW_MIN_HEIGHT),
                rowHeight,
                listOffset: listOffsetRef.current,
                visibleListHeight: visibleListHeight({
                    containerHeight: screenHeightRef.current || windowHeight,
                    snapFraction: RESULTS_SNAP_FRACTIONS[atSnapIndex] ?? 0,
                    handleHeight: RESULTS_SHEET_HANDLE_HEIGHT,
                    headerHeight: headerHeightRef.current,
                }),
            });
        },
        [visibleIds, windowHeight],
    );

    const scrollToRow = useCallback(
        (index: number) => {
            listOffsetRef.current = rowTopOffset(index, visibleIds, rowHeightsRef.current, RESULT_ROW_MIN_HEIGHT);
            listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0 });
        },
        [listRef, visibleIds],
    );

    const showRow = useCallback(
        (id: string) => {
            const index = visibleIds.indexOf(id);
            if (index < 0) return;
            if (isAtTopSnap) {
                setPinnedPlaceId(null);
                scrollToRow(index);
                return;
            }
            setPinnedPlaceId(isRowOnScreen(index, sheetIndex) ? null : id);
        },
        [visibleIds, isAtTopSnap, sheetIndex, isRowOnScreen, scrollToRow],
    );

    const onSheetChange = useCallback(
        (index: number) => {
            setSheetIndex(index);
            if (pinnedPlaceId === null) return;
            const pinnedIndex = visibleIds.indexOf(pinnedPlaceId);
            if (pinnedIndex < 0) {
                setPinnedPlaceId(null);
            } else if (index === RESULTS_TOP_SNAP_INDEX) {
                setPinnedPlaceId(null);
                scrollToRow(pinnedIndex);
            } else if (isRowOnScreen(pinnedIndex, index)) {
                setPinnedPlaceId(null);
            }
        },
        [pinnedPlaceId, visibleIds, isRowOnScreen, scrollToRow],
    );

    const showTopOfList = useCallback(() => {
        setPinnedPlaceId(null);
        // Also below the top snap: after a grabber drag the sheet keeps the list's offset.
        listOffsetRef.current = 0;
        listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }, [listRef]);

    const takeOverFromDrag = useCallback(() => {
        if (!isAtTopSnap) return false;
        setPinnedPlaceId(null);
        return true;
    }, [isAtTopSnap]);

    const onScreenLayout = useCallback((event: LayoutChangeEvent) => {
        screenHeightRef.current = event.nativeEvent.layout.height;
    }, []);
    const onHeaderLayout = useCallback((event: LayoutChangeEvent) => {
        headerHeightRef.current = event.nativeEvent.layout.height;
    }, []);
    const onRowHeightChange = useCallback((id: string, height: number) => {
        rowHeightsRef.current.set(id, height);
    }, []);
    const onListScrollEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
        listOffsetRef.current = event.nativeEvent.contentOffset.y;
    }, []);

    const pinnedId = pinnedPlaceId !== null && pinnedPlaceId === selectedId && !isAtTopSnap ? pinnedPlaceId : null;

    return {
        pinnedId,
        isAtTopSnap,
        showRow,
        showTopOfList,
        takeOverFromDrag,
        onSheetChange,
        onScreenLayout,
        onHeaderLayout,
        onRowHeightChange,
        onListScrollEnd,
    };
}

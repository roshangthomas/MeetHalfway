import { useCallback, useState } from 'react';
import { State } from 'react-native-gesture-handler';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import {
    SCROLLABLE_STATUS,
    useBottomSheetInternal,
    useScrollEventsHandlersDefault,
    type BottomSheetFlatListMethods,
    type ScrollEventHandlerCallbackType,
    type ScrollEventsHandlersHookType,
} from '@gorhom/bottom-sheet';

/** Fields of the scroll handler context that the library's default handlers read. */
interface ScrollLockContext {
    shouldLockInitialPosition: boolean;
    initialContentOffsetY: number;
}

interface AppScrollState {
    /** The sheet is below its top snap point, so the library pins the list's offset. */
    isScrollableLocked: boolean;
    /** The app (not the user) asked to scroll the list, e.g. to a tapped pin's row. */
    isAppScrolling: boolean;
    isHandleDragging: boolean;
}

/**
 * Below the top snap point the library resets every scroll to the pinned offset,
 * which undoes the app's own scrolls. Keep those instead; user scrolling and
 * handle drags keep the library's behaviour.
 */
export function shouldKeepAppScroll({ isScrollableLocked, isAppScrolling, isHandleDragging }: AppScrollState): boolean {
    'worklet';
    return isScrollableLocked && isAppScrolling && !isHandleDragging;
}

/**
 * Builds the Results list's `scrollEventsHandlersHook`: the library defaults, except
 * that scrolls the app starts (flagged with `appScrollRequested`) also work while
 * the sheet is below its top snap point. The list then stays at the new offset,
 * the state the library uses when a scrolled list's sheet is dragged down, so
 * dragging the sheet still moves the sheet. The user's first drag on the list
 * clears the flag. Create once per screen; the returned function is a hook.
 */
export function createAppScrollHandlersHook(appScrollRequested: SharedValue<boolean>): ScrollEventsHandlersHookType {
    return function useAppScrollEventsHandlers(scrollableRef, scrollableContentOffsetY) {
        const defaults = useScrollEventsHandlersDefault(scrollableRef, scrollableContentOffsetY);
        const { animatedScrollableStatus, animatedScrollableState, animatedHandleGestureState } =
            useBottomSheetInternal();

        const keepsAppScroll = useCallback((): boolean => {
            'worklet';
            return shouldKeepAppScroll({
                isScrollableLocked: animatedScrollableStatus.get() === SCROLLABLE_STATUS.LOCKED,
                isAppScrolling: appScrollRequested.get(),
                isHandleDragging: animatedHandleGestureState.get() === State.ACTIVE,
            });
        }, [animatedScrollableStatus, animatedHandleGestureState]);

        /** Make `y` the offset the default handlers pin the list to, and tell the sheet. */
        const holdOffset = useCallback(
            (y: number, context: ScrollLockContext) => {
                'worklet';
                context.shouldLockInitialPosition = true;
                context.initialContentOffsetY = y;
                scrollableContentOffsetY.set(y);
                animatedScrollableState.set((state) => ({ ...state, contentOffsetY: y }));
            },
            [scrollableContentOffsetY, animatedScrollableState],
        );

        const { handleOnScroll: defaultOnScroll, handleOnMomentumEnd: defaultOnMomentumEnd, handleOnBeginDrag: defaultOnBeginDrag } =
            defaults;

        const handleOnScroll: ScrollEventHandlerCallbackType = useCallback(
            (event, context) => {
                'worklet';
                if (keepsAppScroll()) {
                    holdOffset(event.contentOffset.y, context);
                    return;
                }
                defaultOnScroll?.(event, context);
            },
            [keepsAppScroll, holdOffset, defaultOnScroll],
        );

        const handleOnMomentumEnd: ScrollEventHandlerCallbackType = useCallback(
            (event, context) => {
                'worklet';
                if (keepsAppScroll()) {
                    holdOffset(event.contentOffset.y, context);
                    return;
                }
                defaultOnMomentumEnd?.(event, context);
            },
            [keepsAppScroll, holdOffset, defaultOnMomentumEnd],
        );

        const handleOnBeginDrag: ScrollEventHandlerCallbackType = useCallback(
            (event, context) => {
                'worklet';
                appScrollRequested.set(false);
                defaultOnBeginDrag?.(event, context);
            },
            [defaultOnBeginDrag],
        );

        return { ...defaults, handleOnScroll, handleOnMomentumEnd, handleOnBeginDrag };
    };
}

interface ScrollableList {
    current: Pick<BottomSheetFlatListMethods, 'scrollToIndex' | 'scrollToOffset'> | null;
}

export interface AppScrolledList {
    /** Pass to the BottomSheetFlatList's `scrollEventsHandlersHook`. */
    scrollEventsHandlersHook: ScrollEventsHandlersHookType;
    /** Scrolls row `index` to the top of the list, at any snap point. */
    scrollToRow: (index: number) => void;
    /** Jumps the list back to its first row, at any snap point. */
    scrollToTop: () => void;
    /** True from an app scroll until the user next drags the list. */
    appScrollRequested: SharedValue<boolean>;
}

/**
 * App-driven scrolling for a list inside the bottom sheet. Each scroll first sets
 * the flag on the UI thread and only then runs, so the scroll handlers already see
 * it on the scroll's first event.
 */
export function useAppScrolledList(listRef: ScrollableList): AppScrolledList {
    const appScrollRequested = useSharedValue(false);
    const [scrollEventsHandlersHook] = useState(() => createAppScrollHandlersHook(appScrollRequested));

    const runAppScroll = useCallback(
        (scroll: () => void) => {
            scheduleOnUI(() => {
                'worklet';
                appScrollRequested.set(true);
                scheduleOnRN(scroll);
            });
        },
        [appScrollRequested],
    );

    const scrollToRow = useCallback(
        (index: number) => runAppScroll(() => listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0 })),
        [runAppScroll, listRef],
    );

    const scrollToTop = useCallback(
        () => runAppScroll(() => listRef.current?.scrollToOffset({ offset: 0, animated: false })),
        [runAppScroll, listRef],
    );

    return { scrollEventsHandlersHook, scrollToRow, scrollToTop, appScrollRequested };
}
